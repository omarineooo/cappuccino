import type { Localized } from "@/lib/path";

/** The fields and focuses a student picks from. Names only: the skills stay on the server. */

export interface Focus {
  id: string;
  name: Localized;
}

export interface Field {
  id: string;
  name: Localized;
  /** One short line, e.g. "Break it, then protect it". */
  line: Localized;
  focuses: Focus[];
}

export const FIELDS: Field[] = [
  {
    id: "security",
    name: { en: "Cybersecurity", ar: "الأمن السيبراني" },
    line: { en: "Understand how things break, then protect them.", ar: "افهم كيف تُكسر الأنظمة، ثم احمها." },
    focuses: [
      { id: "reverse-engineering", name: { en: "Reverse engineering", ar: "الهندسة العكسية" } },
      { id: "cryptography", name: { en: "Cryptography", ar: "التشفير" } },
      { id: "web-security", name: { en: "Web security", ar: "أمن الويب" } },
      { id: "forensics", name: { en: "Digital forensics", ar: "التحقيق الجنائي الرقمي" } },
    ],
  },
  {
    id: "ai",
    name: { en: "Artificial intelligence", ar: "الذكاء الاصطناعي" },
    line: { en: "Teach machines to learn from data.", ar: "علّم الآلة أن تتعلم من البيانات." },
    focuses: [
      { id: "machine-learning", name: { en: "Machine learning", ar: "تعلم الآلة" } },
      { id: "computer-vision", name: { en: "Computer vision", ar: "الرؤية الحاسوبية" } },
      { id: "nlp", name: { en: "Natural language processing", ar: "معالجة اللغات الطبيعية" } },
    ],
  },
  {
    id: "web",
    name: { en: "Web development", ar: "تطوير الويب" },
    line: { en: "Build what people see, and what runs behind it.", ar: "ابنِ ما يراه الناس وما يعمل خلفه." },
    focuses: [
      { id: "frontend", name: { en: "Frontend", ar: "الواجهة الأمامية" } },
      { id: "backend", name: { en: "Backend and APIs", ar: "الخلفية وواجهات API" } },
      { id: "web-performance", name: { en: "Web performance", ar: "أداء الويب" } },
    ],
  },
  {
    id: "networks",
    name: { en: "Computer networks", ar: "شبكات الحاسوب" },
    line: { en: "See how data travels from one machine to another.", ar: "شاهد كيف تنتقل البيانات من جهاز إلى آخر." },
    focuses: [
      { id: "socket-programming", name: { en: "Socket programming", ar: "برمجة الـ sockets" } },
      { id: "routing", name: { en: "Routing", ar: "التوجيه في الشبكات" } },
      { id: "packet-analysis", name: { en: "Packet analysis", ar: "تحليل الحزم" } },
    ],
  },
  {
    id: "games",
    name: { en: "Game development", ar: "تطوير الألعاب" },
    line: { en: "Make worlds that move, think and look alive.", ar: "اصنع عوالم تتحرك وتفكر وتبدو حية." },
    focuses: [
      { id: "game-ai", name: { en: "Game AI", ar: "ذكاء الألعاب" } },
      { id: "game-physics", name: { en: "Game physics", ar: "فيزياء الألعاب" } },
      { id: "procedural-generation", name: { en: "Procedural generation", ar: "التوليد الإجرائي" } },
      { id: "graphics", name: { en: "Graphics", ar: "الرسوميات" } },
    ],
  },
  {
    id: "data",
    name: { en: "Data and databases", ar: "البيانات وقواعد البيانات" },
    line: { en: "Store, query and understand data at scale.", ar: "خزّن البيانات واستعلم عنها وافهمها على نطاق واسع." },
    focuses: [
      { id: "sql-databases", name: { en: "Databases and SQL", ar: "قواعد البيانات وSQL" } },
      { id: "data-analysis", name: { en: "Data analysis", ar: "تحليل البيانات" } },
      { id: "data-pipelines", name: { en: "Data pipelines", ar: "خطوط معالجة البيانات" } },
    ],
  },
  {
    id: "embedded",
    name: { en: "Embedded systems", ar: "الأنظمة المدمجة" },
    line: { en: "Program small devices that sense and act.", ar: "برمج أجهزة صغيرة تستشعر وتتصرف." },
    focuses: [
      { id: "microcontrollers", name: { en: "Microcontrollers", ar: "المتحكمات الدقيقة" } },
      { id: "sensors-signals", name: { en: "Sensors and signals", ar: "الحساسات والإشارات" } },
      { id: "robotics", name: { en: "Robotics", ar: "الروبوتات" } },
    ],
  },
  {
    id: "systems",
    name: { en: "Systems programming", ar: "برمجة الأنظمة" },
    line: { en: "Learn what runs under every program.", ar: "تعلم ما يعمل تحت كل برنامج." },
    focuses: [
      { id: "operating-systems", name: { en: "Operating systems", ar: "أنظمة التشغيل" } },
      { id: "compilers", name: { en: "Compilers", ar: "المترجمات" } },
      { id: "filesystems", name: { en: "File systems", ar: "أنظمة الملفات" } },
    ],
  },
];
