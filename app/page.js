import Link from 'next/link';
import {
  IconArrowLeft,
  IconBolt,
  IconChart,
  IconChat,
  IconCheck,
  IconCode,
  IconLayers,
  IconSend,
  IconSparkles,
  IconTarget,
  IconTrophy,
  IconVolume,
} from '@/components/Icons';
import { MOCK_PROBLEMS } from '@/mock/problems';

const FEATURES = [
  {
    icon: IconTarget,
    title: 'اختيار المستوى والموضوع',
    body: 'بنقرا الـrating والـtags من Codeforces، ونرتّبلك ٥ مسائل من الأسهل للأصعب على مستواك بالظبط.',
  },
  {
    icon: IconBolt,
    title: 'حكم فوري',
    body: 'اكتب C++ في المتصفح وابعت. الكود بيتنفّذ في عزل على السيرفر، وبترجعلك Accepted أو Wrong Answer في ثواني.',
  },
  {
    icon: IconChat,
    title: 'شرح عربي ليه الحل غلط',
    body: 'مش بس إنك غلطت. بتعرف سبب الغلط بالعربي، وإيه الفكرة اللي فاتتك، من غير ما حد يحللك المسألة.',
  },
  {
    icon: IconLayers,
    title: 'الموقع بيسألك عن حلك',
    body: 'قبل الشرح بيسألك فكرت إزاي. عشان تتعلم من تفكيرك، مش تاخد الحل جاهز.',
  },
  {
    icon: IconChart,
    title: 'خريطة نقاط الضعف',
    body: 'كل غلطة بتتسجل بموضوعها، فتطلعلك أنهي topics بتغلط فيها أكتر وتذاكرها الأول.',
  },
  {
    icon: IconVolume,
    title: 'شرح صوتي وبوت تيليجرام',
    body: 'نفس الشرح تسمعه صوت بالعربي، وكل يوم مسألة تتبعتلك على تيليجرام تفضل ماشي.',
  },
];

const STEPS = [
  {
    title: 'اختار مستواك',
    body: 'مبتدئ ولا متوسط ولا خبير، واختار الموضوع اللي عايز تتمرن عليه.',
  },
  {
    title: 'حل في المتصفح',
    body: 'محرر كود جوه الصفحة، مفيش تحميل ولا تنصيب. تبعت وتشوف النتيجة.',
  },
  {
    title: 'افهم غلطتك',
    body: 'شرح عربي بيقولك الغلط فين، والموضوع بيتسجل في خريطة نقاط ضعفك.',
  },
];

export default function HomePage() {
  return (
    <div className="pb-8">
      <section className="container-page pt-14 sm:pt-20">
        <div className="animate-fade-up">
          <span className="inline-flex items-center gap-2 rounded-full border border-line bg-panel/60 px-4 py-1.5 text-xs font-semibold text-muted">
            <IconSparkles className="h-3.5 w-3.5 text-gold" />
            JudgeCraft 2026 · نسخة الديمو
          </span>

          <h1 className="mt-6 max-w-3xl text-4xl font-extrabold leading-[1.2] sm:text-5xl lg:text-6xl">
            اتمرّن على مسائل <span className="text-gradient">ICPC</span>
            <br />
            على مقاس مستواك
          </h1>

          <p className="mt-5 max-w-2xl text-base leading-relaxed text-muted sm:text-lg">
            مسائل Codeforces متفلترة بالمستوى والموضوع، محرر كود جوه المتصفح، حكم فوري، وشرح
            عربي بيقولك غلطت فين. من غير ما تسيب الموقع.
          </p>

          <div className="mt-8 flex flex-wrap items-center gap-3">
            <Link href="/problems" className="btn-primary">
              ابدأ التمرين
              <IconArrowLeft className="h-4 w-4" />
            </Link>
            <Link href="/login" className="btn-ghost">
              اعمل حساب
            </Link>
          </div>

          <dl className="mt-12 grid grid-cols-2 gap-4 sm:grid-cols-4">
            {[
              { label: 'مسألة من Codeforces', value: '10K+' },
              { label: 'لغة برمجة', value: '3' },
              { label: 'وقت الحكم', value: '< 3 ث' },
              { label: 'شرح بالعربي', value: '100%' },
            ].map((stat) => (
              <div key={stat.label} className="card px-4 py-4">
                <dt className="text-[11px] font-medium text-muted">{stat.label}</dt>
                <dd className="mt-1 font-mono text-xl font-bold text-ink">{stat.value}</dd>
              </div>
            ))}
          </dl>
        </div>
      </section>

      <section className="container-page mt-20">
        <div className="flex items-end justify-between gap-4">
          <div>
            <h2 className="text-2xl font-extrabold sm:text-3xl">إيه اللي جوه الموقع</h2>
            <p className="mt-2 max-w-xl text-sm text-muted">
              كل حاجة الطالب محتاجها عشان يذاكر لوحده، في مكان واحد.
            </p>
          </div>
        </div>

        <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {FEATURES.map(({ icon: Icon, title, body }, index) => (
            <article
              key={title}
              className="card group p-6 transition duration-300 hover:-translate-y-1 hover:border-brand/40"
              style={{ animationDelay: `${index * 60}ms` }}
            >
              <span className="inline-flex h-11 w-11 items-center justify-center rounded-xl border border-line bg-panel/60 text-brand transition group-hover:border-brand/50 group-hover:text-brand2">
                <Icon className="h-5 w-5" />
              </span>
              <h3 className="mt-4 text-base font-bold">{title}</h3>
              <p className="mt-2 text-sm leading-relaxed text-muted">{body}</p>
            </article>
          ))}
        </div>
      </section>

      <section className="container-page mt-20">
        <div className="card overflow-hidden p-6 sm:p-10">
          <div className="flex flex-wrap items-center gap-3">
            <IconTrophy className="h-5 w-5 text-gold" />
            <h2 className="text-xl font-extrabold sm:text-2xl">بيشتغل إزاي</h2>
          </div>

          <ol className="mt-8 grid gap-6 sm:grid-cols-3">
            {STEPS.map((step, index) => (
              <li key={step.title} className="relative">
                <span className="flex h-9 w-9 items-center justify-center rounded-full border border-line bg-panel/70 font-mono text-sm font-bold text-brand">
                  {index + 1}
                </span>
                <h3 className="mt-3 text-sm font-bold">{step.title}</h3>
                <p className="mt-1.5 text-sm leading-relaxed text-muted">{step.body}</p>
              </li>
            ))}
          </ol>
        </div>
      </section>

      <section className="container-page mt-20">
        <div className="grid gap-4 lg:grid-cols-[1.1fr_0.9fr]">
          <div className="card p-6 sm:p-8">
            <div className="flex items-center gap-2 text-xs font-semibold text-muted">
              <IconCode className="h-4 w-4 text-brand2" />
              مسائل جاهزة دلوقتي
            </div>
            <ul className="mt-4 divide-y divide-line/70">
              {MOCK_PROBLEMS.slice(0, 5).map((problem) => (
                <li key={problem.id}>
                  <Link
                    href={`/problems/${problem.id}`}
                    className="flex items-center justify-between gap-3 py-3 transition hover:text-brand"
                  >
                    <span className="flex items-center gap-3">
                      <span className="font-mono text-xs text-muted">{problem.id}</span>
                      <span className="text-sm font-semibold">{problem.name}</span>
                    </span>
                    <span className="font-mono text-xs text-gold">{problem.rating}</span>
                  </Link>
                </li>
              ))}
            </ul>
            <Link
              href="/problems"
              className="mt-4 inline-flex items-center gap-2 text-sm font-semibold text-brand hover:text-brand2"
            >
              كل المسائل
              <IconArrowLeft className="h-4 w-4" />
            </Link>
          </div>

          <div className="card flex flex-col justify-between gap-6 p-6 sm:p-8">
            <div>
              <div className="flex items-center gap-2 text-xs font-semibold text-muted">
                <IconSend className="h-4 w-4 text-brand2" />
                مسألة كل يوم
              </div>
              <h3 className="mt-3 text-lg font-extrabold">
                بوت تيليجرام بيبعتلك مسألة على مستواك
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-muted">
                تفضل ماشي حتى لو مش فاتح الموقع. المسألة بتوصل على تيليجرام، وبتحلها من هنا.
              </p>
            </div>

            <ul className="space-y-2 text-sm text-muted">
              {['حل في المتصفح', 'حكم فوري على الكود', 'شرح عربي للغلط'].map((item) => (
                <li key={item} className="flex items-center gap-2">
                  <IconCheck className="h-4 w-4 text-good" />
                  {item}
                </li>
              ))}
            </ul>
          </div>
        </div>
      </section>

      <section className="container-page mt-20">
        <div className="relative overflow-hidden rounded-3xl border border-line/80 bg-surface/70 px-6 py-12 text-center sm:px-12">
          <div className="absolute inset-x-0 -top-24 mx-auto h-48 w-48 rounded-full bg-brand/30 blur-[90px]" />
          <h2 className="relative text-2xl font-extrabold sm:text-3xl">
            جاهز تبدأ أول مسألة؟
          </h2>
          <p className="relative mx-auto mt-3 max-w-lg text-sm text-muted">
            اختار مستواك وموضوعك، وخد أول ٥ مسائل في أقل من دقيقة.
          </p>
          <Link href="/problems" className="btn-primary relative mt-7">
            ابدأ دلوقتي
            <IconArrowLeft className="h-4 w-4" />
          </Link>
        </div>
      </section>
    </div>
  );
}
