#!/usr/bin/env node
/**
 * استيراد مسائل من Codeforces لـSupabase.
 *
 *   npm run import -- --min 800 --max 1000 --limit 30
 *   npm run import -- --min 800 --max 1000 --limit 10 --with-samples
 *
 * --with-samples بيجيب نص المسألة والأمثلة من صفحة المسألة نفسها.
 * ده أبطأ (طلب لكل مسألة) وساعات Codeforces بيرفض الطلبات السريعة،
 * فبنستنى شوية بين كل طلب.
 */

import { readFileSync, existsSync } from 'node:fs';
import { createClient } from '@supabase/supabase-js';
import {
  extractSamples,
  extractStatement,
  fetchProblemPage,
} from '../lib/codeforces.mjs';

function loadEnvFile(path = '.env.local') {
  if (!existsSync(path)) return;
  const content = readFileSync(path, 'utf8');
  for (const line of content.split('\n')) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;
    const index = trimmed.indexOf('=');
    if (index === -1) continue;
    const key = trimmed.slice(0, index).trim();
    const value = trimmed.slice(index + 1).trim();
    if (key && !process.env[key]) process.env[key] = value;
  }
}

function parseArgs(argv) {
  const args = { min: 800, max: 1000, limit: 20, topic: null, withSamples: false };
  for (let index = 0; index < argv.length; index += 1) {
    const arg = argv[index];
    if (arg === '--min') args.min = Number(argv[++index]);
    else if (arg === '--max') args.max = Number(argv[++index]);
    else if (arg === '--limit') args.limit = Number(argv[++index]);
    else if (arg === '--topic') args.topic = argv[++index];
    else if (arg === '--with-samples') args.withSamples = true;
  }
  return args;
}

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

async function main() {
  loadEnvFile();

  const args = parseArgs(process.argv.slice(2));

  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!supabaseUrl || !serviceKey) {
    console.error('ناقص NEXT_PUBLIC_SUPABASE_URL أو SUPABASE_SERVICE_ROLE_KEY في .env.local');
    process.exit(1);
  }

  const supabase = createClient(supabaseUrl, serviceKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  console.log(`بنجيب مسائل من Codeforces (${args.min}–${args.max})...`);
  const response = await fetch('https://codeforces.com/api/problemset.problems');
  const payload = await response.json();
  if (payload.status !== 'OK') {
    console.error('Codeforces رفض الطلب:', payload.comment);
    process.exit(1);
  }

  let problems = payload.result.problems.filter(
    (problem) =>
      problem.contestId &&
      problem.index &&
      problem.rating >= args.min &&
      problem.rating <= args.max &&
      (!args.topic || problem.tags.includes(args.topic))
  );

  problems = problems.slice(0, args.limit);

  if (problems.length === 0) {
    console.log('مفيش مسائل بالمواصفات دي.');
    return;
  }

  console.log(`هنستورد ${problems.length} مسألة.`);

  for (const problem of problems) {
    const id = `${problem.contestId}${problem.index}`;
    const row = {
      id,
      name: problem.name,
      rating: problem.rating,
      tags: problem.tags,
      url: `https://codeforces.com/problemset/problem/${problem.contestId}/${problem.index}`,
      time_limit: 2,
      memory_limit: 256,
    };

    let tests = [];

    if (args.withSamples) {
      try {
        const html = await fetchProblemPage(problem.contestId, problem.index);
        const { statement, inputFormat, outputFormat } = extractStatement(html);
        row.statement = statement || null;
        row.input_format = inputFormat;
        row.output_format = outputFormat;
        tests = extractSamples(html).map((sample, position) => ({
          position,
          input: sample.input,
          expected_output: sample.output,
          is_sample: true,
        }));
        await sleep(1200);
      } catch (error) {
        console.warn(`  ${id}: فشل جلب النص (${error.message})، هنسجل الميتاداتا بس`);
      }
    }

    const { error: upsertError } = await supabase.from('problems').upsert(row, { onConflict: 'id' });
    if (upsertError) {
      console.warn(`  ${id}: ${upsertError.message}`);
      continue;
    }

    if (tests.length > 0) {
      await supabase.from('problem_tests').delete().eq('problem_id', id);
      const { error: testsError } = await supabase
        .from('problem_tests')
        .insert(tests.map((test) => ({ ...test, problem_id: id })));
      if (testsError) console.warn(`  ${id}: التستات فشلت (${testsError.message})`);
    }

    console.log(`  ${id} · ${problem.name} · ${problem.rating}`);
  }

  console.log('خلصنا.');
}

main().catch((error) => {
  console.error('حصلت مشكلة:', error);
  process.exit(1);
});
