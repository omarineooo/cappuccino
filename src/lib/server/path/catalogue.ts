import type { Localized, PathLink } from "@/lib/path";
import type { TopicId } from "@/lib/types";

/**
 * The fine skills inside every focus of data/fields.ts. A skill is a real task of the
 * field that is also a contest problem: `topic` is what it trains, `scenario` is what the
 * problem writer gets. Server only.
 */

export interface Skill {
  id: string;
  name: Localized;
  topic: TopicId;
  /** English. The real situation, its data and its rules, for the problem writer. */
  scenario: string;
  /** English words for finding articles and projects. */
  search: string;
}

export interface FocusContent {
  skills: Skill[];
  links: PathLink[];
}

/** Keyed "field/focus". */
export const CATALOGUE: Record<string, FocusContent> = {
  "ai/machine-learning": {
    skills: [
      {
        id: "ml-knn-vote",
        name: { en: "Nearest-neighbour vote", ar: "تصويت أقرب الجيران" },
        topic: "sorting",
        scenario: "A nearest-neighbour classifier labels a query point by taking the k training points closest to it on a number line and picking their most common label. Distance is the absolute difference; ties in distance go to the smaller coordinate, then to the smaller label; a tie in votes goes to the smaller label. Print the predicted label.",
        search: "k-nearest neighbors algorithm",
      },
      {
        id: "ml-length-batching",
        name: { en: "Grouping samples into batches", ar: "تجميع العينات في دفعات" },
        topic: "greedy",
        scenario: "Text samples have different token counts. They are placed into batches in the given order, each batch a block of consecutive samples padded to its longest one, so a batch of b samples whose longest has m tokens uses b*m memory units, at most M. Each sample alone fits. Print the fewest batches needed.",
        search: "stochastic gradient descent",
      },
      {
        id: "ml-f1-fraction",
        name: { en: "F1 score as a fraction", ar: "مقياس F1 ككسر" },
        topic: "math",
        scenario: "Model predictions are compared with the true labels, where 1 means positive. The F1 score equals 2*TP / (2*TP + FP + FN). Given the true and predicted labels of n examples, print F1 as an irreducible fraction p/q (print 0/1 when TP is zero).",
        search: "f-score",
      },
      {
        id: "ml-feature-budget",
        name: { en: "Choosing features under a time budget", ar: "اختيار الميزات ضمن ميزانية زمنية" },
        topic: "dp",
        scenario: "A model on a phone may spend at most B milliseconds extracting features. Each feature has an integer extraction time and an integer importance. Print the largest total importance of a set of features whose total time is at most B.",
        search: "feature selection",
      },
      {
        id: "ml-stable-stretch",
        name: { en: "Longest stable training stretch", ar: "أطول فترة تدريب مستقرة" },
        topic: "two-pointers",
        scenario: "During training the loss is logged after every epoch as an integer in thousandths. A stretch of consecutive epochs is stable when its highest and lowest logged loss differ by at most d. Print the length of the longest stable stretch.",
        search: "early stopping",
      },
    ],
    links: [
      { title: "Kaggle Learn: Intro to Machine Learning", url: "https://www.kaggle.com/learn/intro-to-machine-learning", kind: "practice", note: "Short lessons with runnable notebooks" },
      { title: "Google Machine Learning Crash Course", url: "https://developers.google.com/machine-learning/crash-course", kind: "read", note: "Concepts with interactive exercises" },
      { title: "scikit-learn User Guide", url: "https://scikit-learn.org/stable/user_guide.html", kind: "read", note: "How the classic algorithms work" },
      { title: "Kaggle: Digit Recognizer", url: "https://www.kaggle.com/competitions/digit-recognizer", kind: "project", note: "A first competition on handwritten digits" },
    ],
  },
  "ai/computer-vision": {
    skills: [
      {
        id: "cv-blob-count",
        name: { en: "Counting objects in a binary image", ar: "عد الأجسام في صورة ثنائية" },
        topic: "graphs",
        scenario: "A thresholded image is a grid of 0 and 1 pixels. Each group of 1-pixels that touch along a side (up, down, left or right) is one object, for example one cell under a microscope. Given the grid, print how many objects it holds.",
        search: "connected-component labeling",
      },
      {
        id: "cv-box-sum",
        name: { en: "Fast rectangle sums in an image", ar: "مجاميع المستطيلات السريعة في الصورة" },
        topic: "data-structures",
        scenario: "Image-processing code often needs the total brightness of a rectangle of pixels, many times on the same image. Given a grid of pixel values and queries, each with a top-left and a bottom-right corner, print the sum of the pixel values inside the rectangle, borders included, for every query.",
        search: "summed-area table",
      },
      {
        id: "cv-dedup-detections",
        name: { en: "Removing duplicate detections", ar: "إزالة الكشوفات المكررة" },
        topic: "greedy",
        scenario: "An object detector reports boxes along one axis as intervals with an integer confidence. To remove duplicates, the interval with the best confidence (smaller index on ties) is kept, every other interval whose overlap with it is more than half of their union is dropped, and this repeats on the rest. Print how many intervals are kept.",
        search: "object detection",
      },
      {
        id: "cv-seam-cost",
        name: { en: "Cheapest seam to remove", ar: "أرخص مسار يمكن حذفه" },
        topic: "dp",
        scenario: "To shrink a picture without squashing it, a vertical seam is cut: one pixel from every row, where the pixel in the next row is directly below or one column to the left or right of the previous one. Every pixel has an integer energy. Given the energy grid, print the smallest total energy of a seam.",
        search: "seam carving",
      },
      {
        id: "cv-edge-count",
        name: { en: "Counting strong edge pixels", ar: "عد بكسلات الحواف القوية" },
        topic: "implementation",
        scenario: "An edge detector slides a 3x3 kernel over a grayscale image: the response at an inner pixel is the sum of the nine neighbourhood values times their kernel weights. Given the image, the kernel and a threshold T, print how many inner pixels (not on the border) have a response whose absolute value is at least T.",
        search: "sobel operator",
      },
    ],
    links: [
      { title: "Stanford CS231n", url: "https://cs231n.github.io/", kind: "read", note: "Notes of the well known vision course" },
      { title: "OpenCV Tutorials", url: "https://docs.opencv.org/4.x/d9/df8/tutorial_root.html", kind: "practice", note: "Code examples for core image operations" },
      { title: "Computer Vision: Algorithms and Applications", url: "https://szeliski.org/Book/", kind: "read", note: "Free book by Richard Szeliski" },
      { title: "Kaggle: Digit Recognizer", url: "https://www.kaggle.com/competitions/digit-recognizer", kind: "project", note: "Classify images of digits" },
    ],
  },
  "ai/nlp": {
    skills: [
      {
        id: "nlp-bpe-merges",
        name: { en: "Applying byte-pair merges", ar: "تطبيق دمج أزواج البايت" },
        topic: "strings",
        scenario: "A tokenizer splits a word into single characters and then applies its merge rules in priority order: it takes the rule with the lowest number among the adjacent token pairs present and merges all occurrences of that pair, scanning left to right, repeating until no rule applies. Given the rules (pairs of strings) and a word, print the final tokens separated by spaces.",
        search: "byte pair encoding",
      },
      {
        id: "nlp-edit-distance",
        name: { en: "Distance between two words", ar: "المسافة بين كلمتين" },
        topic: "dp",
        scenario: "A spell checker suggests the dictionary word closest to what the user typed. Closeness is the fewest single-letter insertions, deletions or replacements that turn one word into the other. Given the typed word and a dictionary word, print this number.",
        search: "levenshtein distance",
      },
      {
        id: "nlp-top-bigram",
        name: { en: "Most frequent word pair", ar: "أكثر زوج كلمات تكرارا" },
        topic: "data-structures",
        scenario: "To find common phrases, a language tool counts pairs of neighbouring words in a text. Given the words in order, print the most frequent pair of adjacent words as 'first second'; among equally frequent pairs print the smallest one, comparing the first word and then the second in dictionary order.",
        search: "n-gram",
      },
      {
        id: "nlp-chunk-split",
        name: { en: "Splitting a document into chunks", ar: "تقسيم مستند إلى أجزاء" },
        topic: "binary-search",
        scenario: "A retrieval system splits a long document, a list of sentences with their token counts, into at most k chunks of consecutive sentences so that each chunk fits an embedding model. It wants the largest chunk to be as small as possible. Print the smallest possible token count of the largest chunk.",
        search: "retrieval-augmented generation",
      },
      {
        id: "nlp-snippet-window",
        name: { en: "Shortest snippet with all query words", ar: "أقصر مقتطف يضم كلمات البحث" },
        topic: "two-pointers",
        scenario: "A search engine shows a snippet: the shortest stretch of consecutive words of the document that contains every different word of the query at least once. Given the document words and the query words, print the length of the shortest such stretch, or -1 if some query word never appears.",
        search: "information retrieval",
      },
    ],
    links: [
      { title: "Hugging Face LLM Course", url: "https://huggingface.co/learn/llm-course", kind: "practice", note: "Hands-on course on language models" },
      { title: "Speech and Language Processing", url: "https://web.stanford.edu/~jurafsky/slp3/", kind: "read", note: "Free textbook by Jurafsky and Martin" },
      { title: "Neural Networks: Zero to Hero", url: "https://karpathy.ai/zero-to-hero.html", kind: "project", note: "Build a language model from scratch" },
      { title: "Stanford CS224n", url: "https://web.stanford.edu/class/cs224n/", kind: "read", note: "Course on deep learning for NLP" },
    ],
  },
  "web/frontend": {
    skills: [
      {
        id: "fe-tag-nesting",
        name: { en: "Checking tag nesting", ar: "فحص تداخل الوسوم" },
        topic: "data-structures",
        scenario: "A browser checks that HTML tags are nested properly: every closing tag must match the most recently opened tag that is still open. Given a sequence of opening and closing tags, print the position (from 1) of the first closing tag that matches nothing or the wrong tag. If the sequence ends with tags still open, print its length plus 1; print 0 if it is well nested.",
        search: "html element",
      },
      {
        id: "fe-wrap-rows",
        name: { en: "Counting rows in a wrapping layout", ar: "عد الصفوف في تخطيط متعدد الأسطر" },
        topic: "implementation",
        scenario: "In a wrapping row layout, boxes of given widths are placed left to right in a container of width W, with a gap g between neighbours in the same row. A box that does not fit in the rest of the current row starts a new row. Each box is at most W wide. Print the number of rows used.",
        search: "flexible box layout",
      },
      {
        id: "fe-css-specificity",
        name: { en: "Which CSS rule wins", ar: "أي قاعدة CSS تفوز" },
        topic: "sorting",
        scenario: "When several CSS rules set the same property of an element, the rule with the highest specificity wins: the number of id selectors is compared first, then class selectors, then tag selectors; if all are equal the rule written later wins. Given the three counts of each rule in writing order, print the position of the winning rule.",
        search: "cascading style sheets",
      },
      {
        id: "fe-event-bubbling",
        name: { en: "Counting handlers when an event bubbles", ar: "عد المعالجات عند تصاعد الحدث" },
        topic: "graphs",
        scenario: "Events in a web page bubble up: a click on an element runs that element's handler, then the handler of each ancestor up to the root. The page is a tree whose root is element 1, and some elements have a handler. For each question about a clicked element, print how many handlers run.",
        search: "event bubbling",
      },
      {
        id: "fe-virtual-list",
        name: { en: "Finding the first visible row", ar: "إيجاد أول صف ظاهر" },
        topic: "binary-search",
        scenario: "A long list is shown by a virtual scroller, so only the visible rows are drawn. Rows have different heights and are stacked from the top, starting at pixel 0. For a scroll offset y in pixels, the first visible row is the one whose pixel range, from its top up to but not including its bottom, contains y. Given the heights and several offsets, print the row number (from 1) for each offset.",
        search: "scrolling",
      },
    ],
    links: [
      { title: "MDN Learn Web Development", url: "https://developer.mozilla.org/en-US/docs/Learn_web_development", kind: "read", note: "The reference learning path for HTML, CSS and JS" },
      { title: "The Modern JavaScript Tutorial", url: "https://javascript.info/", kind: "read", note: "Clear and complete JavaScript guide" },
      { title: "The Odin Project", url: "https://www.theodinproject.com/", kind: "project", note: "Free curriculum built around projects" },
      { title: "web.dev Learn", url: "https://web.dev/learn", kind: "read", note: "Free courses on CSS, accessibility and more" },
    ],
  },
  "web/backend": {
    skills: [
      {
        id: "be-lru-hits",
        name: { en: "Cache hits with LRU eviction", ar: "نجاحات الذاكرة المؤقتة مع إخلاء الأقدم" },
        topic: "data-structures",
        scenario: "A server keeps an in-memory cache of at most c entries. When it is full and a new key arrives, it removes the key that was used longest ago; reading a cached key counts as using it. Given the sequence of requested keys, print how many requests are hits, found in the cache.",
        search: "cache replacement policies",
      },
      {
        id: "be-least-connections",
        name: { en: "Balancing by least connections", ar: "موازنة الحمل بأقل اتصالات" },
        topic: "data-structures",
        scenario: "A load balancer sends each request to the server with the fewest requests in progress, using the smallest server number on ties. Request i arrives at time t_i and takes d_i seconds; a server that finishes at the same second a request arrives is already free. Given the requests sorted by arrival, print the server chosen for each.",
        search: "load balancing",
      },
      {
        id: "be-migration-order",
        name: { en: "Order of database migrations", ar: "ترتيب ترحيلات قاعدة البيانات" },
        topic: "graphs",
        scenario: "A database has migrations, and some must run after others. Each migration is applied once, only after all those it depends on, and among those that can run next the one with the smallest number is always picked. Given the dependencies (no cycles), print the order in which the migrations are applied.",
        search: "topological sorting",
      },
      {
        id: "be-job-deadlines",
        name: { en: "Choosing jobs before deadlines", ar: "اختيار المهام قبل مواعيدها" },
        topic: "greedy",
        scenario: "A worker runs one background job per minute, starting at minute 1. Each job has a deadline minute and a reward, and it pays only if it runs in a minute that is not later than its deadline. Given the deadlines and rewards, print the largest total reward the worker can earn.",
        search: "job scheduler",
      },
      {
        id: "be-consistent-hash",
        name: { en: "Which server holds a key", ar: "أي خادم يحفظ المفتاح" },
        topic: "binary-search",
        scenario: "A cache cluster places servers on a ring with positions 0 to 999999999. A key with hash h is stored on the first server whose position is at least h; if there is none, it wraps around to the server with the smallest position. Given the server positions and the key hashes, print the server position for each key.",
        search: "consistent hashing",
      },
    ],
    links: [
      { title: "MDN: HTTP", url: "https://developer.mozilla.org/en-US/docs/Web/HTTP", kind: "read", note: "How requests, headers and status codes work" },
      { title: "Full Stack Open", url: "https://fullstackopen.com/", kind: "project", note: "University course with real projects" },
      { title: "Backend Developer Roadmap", url: "https://roadmap.sh/backend", kind: "read", note: "What to learn and in which order" },
      { title: "Build your own X", url: "https://github.com/codecrafters-io/build-your-own-x", kind: "project", note: "Tutorials for rebuilding servers, databases and more" },
    ],
  },
  "web/web-performance": {
    skills: [
      {
        id: "perf-critical-path",
        name: { en: "Time until the page is loaded", ar: "الزمن حتى اكتمال تحميل الصفحة" },
        topic: "dp",
        scenario: "A page loads resources, some of which can only start after others finish, for example an image requested by a stylesheet. Each resource takes its own time, and all independent downloads run in parallel. Given the times and the dependencies (no cycles), print the time at which the last resource finishes.",
        search: "critical path method",
      },
      {
        id: "perf-connection-queue",
        name: { en: "Loading with limited connections", ar: "التحميل بعدد اتصالات محدود" },
        topic: "data-structures",
        scenario: "A browser opens at most k connections to one site. Requests are taken in the given order and each starts as soon as a connection is free (at time 0 all are free). Request i keeps its connection busy for d_i milliseconds. Print the time at which the last request finishes.",
        search: "http persistent connection",
      },
      {
        id: "perf-debounce",
        name: { en: "Counting debounced requests", ar: "عد الطلبات مع تأخير الإرسال" },
        topic: "implementation",
        scenario: "A search box waits before sending a request: after each keystroke it starts a timer of w milliseconds, and a keystroke before the timer ends restarts it. The request is sent when a keystroke is followed by at least w milliseconds of silence, and also after the last keystroke. Given the keystroke times in order, print how many requests are sent.",
        search: "debounce",
      },
      {
        id: "perf-deadline-assets",
        name: { en: "Resources ready before their deadline", ar: "موارد جاهزة قبل موعدها" },
        topic: "greedy",
        scenario: "A page downloads resources one after another on a single link. Resource i needs t_i seconds and must be ready by second d_i, or it blocks the first paint. A resource that would be late is skipped and costs no time. Print the largest number of resources that can be ready on time.",
        search: "web performance",
      },
      {
        id: "perf-percentile",
        name: { en: "Latency percentile", ar: "نسبة مئوية لزمن الاستجابة" },
        topic: "sorting",
        scenario: "Teams report the p-th percentile of response times: sort the n times and take the value at rank ceil(p*n/100), where rank 1 is the smallest. Given the times and p, print that value.",
        search: "percentile",
      },
    ],
    links: [
      { title: "web.dev: Learn Performance", url: "https://web.dev/learn/performance", kind: "read", note: "Free course on fast pages" },
      { title: "PageSpeed Insights", url: "https://pagespeed.web.dev/", kind: "practice", note: "Measure a real page and read the advice" },
      { title: "MDN: HTTP caching", url: "https://developer.mozilla.org/en-US/docs/Web/HTTP/Guides/Caching", kind: "read", note: "How browsers and servers cache responses" },
      { title: "High Performance Browser Networking", url: "https://hpbn.co/", kind: "read", note: "Free book on TCP, TLS and HTTP performance" },
    ],
  },
  "networks/socket-programming": {
    skills: [
      {
        id: "sock-framing",
        name: { en: "Messages in a TCP byte stream", ar: "الرسائل في تدفق بايتات TCP" },
        topic: "implementation",
        scenario: "TCP delivers a byte stream in arbitrary pieces, with no message boundaries. In one protocol every message starts with a one-byte length L followed by L body bytes. Given the pieces in arrival order, print after each piece the total number of complete messages received so far.",
        search: "transmission control protocol",
      },
      {
        id: "sock-reassembly",
        name: { en: "Next expected byte", ar: "البايت المتوقع التالي" },
        topic: "sorting",
        scenario: "A TCP receiver gets segments out of order. A segment carries the bytes from its start sequence number up to start+length-1, and segments never overlap. After every arriving segment, the receiver reports the next byte it expects: the smallest sequence number, counting from 0, that has not arrived yet. Print these numbers.",
        search: "sliding window protocol",
      },
      {
        id: "sock-slow-start",
        name: { en: "Round trips in TCP slow start", ar: "جولات الذهاب والإياب في البدء البطيء" },
        topic: "math",
        scenario: "A TCP sender starts with a window of 1 segment and sends one window per round trip. While the window is below the threshold T it doubles each round trip, but never beyond T; once it equals T it grows by exactly 1 segment per round trip. Print the number of round trips needed to send at least N segments.",
        search: "tcp congestion control",
      },
      {
        id: "sock-idle-timeout",
        name: { en: "Connections closed by idle timeout", ar: "اتصالات أغلقها مؤقت الخمول" },
        topic: "data-structures",
        scenario: "A server closes a connection that stays silent for more than T seconds between two consecutive data arrivals. Given the log of arrivals as (time, connection id) pairs sorted by time, print how many different connections had at least one such gap and were therefore closed.",
        search: "keepalive",
      },
      {
        id: "sock-gossip-hops",
        name: { en: "Spreading a message across peers", ar: "انتشار رسالة بين الأقران" },
        topic: "graphs",
        scenario: "In a peer-to-peer network every node keeps TCP connections to some other nodes. A node that learns a new block forwards it over all its connections, and each forwarding step takes one time unit for all nodes at once. Starting from one node, print the number of steps until every node has the block, or -1 if some node never gets it.",
        search: "gossip protocol",
      },
    ],
    links: [
      { title: "Beej's Guide to Network Programming", url: "https://beej.us/guide/bgnet/", kind: "read", note: "The classic guide to sockets in C" },
      { title: "Socket Programming HOWTO", url: "https://docs.python.org/3/howto/sockets.html", kind: "read", note: "Short Python introduction to sockets" },
      { title: "Socket Programming in Python", url: "https://realpython.com/python-sockets/", kind: "practice", note: "Build echo and chat servers step by step" },
      { title: "Build your own X", url: "https://github.com/codecrafters-io/build-your-own-x", kind: "project", note: "Rebuild servers and protocols from scratch" },
    ],
  },
  "networks/routing": {
    skills: [
      {
        id: "route-link-state",
        name: { en: "Cheapest path between routers", ar: "أرخص مسار بين الموجهات" },
        topic: "graphs",
        scenario: "Routers in a network learn the link costs and each computes the cheapest path to every other router. Given the routers, the links with their costs (every link works in both directions), a source and a destination router, print the lowest total cost of a path, or -1 if none exists.",
        search: "open shortest path first",
      },
      {
        id: "route-longest-prefix",
        name: { en: "Longest matching prefix", ar: "أطول بادئة مطابقة" },
        topic: "data-structures",
        scenario: "A router's table has entries, each a binary prefix such as 1011 with a next-hop number. For a destination address (a binary string) the router uses the entry with the longest prefix the address starts with. Given the table (all prefixes differ) and destination addresses, print the next hop of each, or 0 if no prefix matches.",
        search: "longest prefix match",
      },
      {
        id: "route-union-blocks",
        name: { en: "Addresses covered by announced blocks", ar: "العناوين التي تغطيها الكتل المعلنة" },
        topic: "sorting",
        scenario: "Neighbours announce blocks of addresses, each a range of consecutive addresses from a to b. Blocks may overlap. Before aggregating the routes, an operator wants to know how many distinct addresses are covered in total. Given the ranges, print that number.",
        search: "classless inter-domain routing",
      },
      {
        id: "route-ecmp-paths",
        name: { en: "Counting equal-cost shortest paths", ar: "عد المسارات الأقصر المتساوية" },
        topic: "dp",
        scenario: "With equal-cost multipath routing, a router splits traffic over all cheapest paths. In a network where every link has cost 1 and works in both directions, given the routers, the links, a source and a destination, print the number of different shortest paths from the source to the destination, modulo 1000000007.",
        search: "equal-cost multi-path routing",
      },
      {
        id: "route-widest-path",
        name: { en: "Path with the most bandwidth", ar: "المسار ذو أكبر عرض نطاق" },
        topic: "binary-search",
        scenario: "Links in a network have a bandwidth, and the bandwidth of a path is the smallest bandwidth among its links. Given the routers, the two-way links with their bandwidths, a source and a destination, print the largest bandwidth any path between them has, or -1 if they are not connected.",
        search: "widest path problem",
      },
    ],
    links: [
      { title: "Computer Networking: A Top-Down Approach", url: "https://gaia.cs.umass.edu/kurose_ross/", kind: "read", note: "Companion site with slides and labs" },
      { title: "Stanford CS144", url: "https://cs144.github.io/", kind: "project", note: "Build a TCP stack and a router" },
      { title: "Mininet", url: "https://mininet.org/", kind: "project", note: "Emulate whole networks on one laptop" },
      { title: "Cloudflare Learning Center", url: "https://www.cloudflare.com/learning/", kind: "read", note: "Plain explanations of BGP, DNS and more" },
    ],
  },
  "networks/packet-analysis": {
    skills: [
      {
        id: "pkt-checksum",
        name: { en: "Computing an Internet checksum", ar: "حساب مجموع التحقق في الإنترنت" },
        topic: "math",
        scenario: "The Internet checksum covers data as 16-bit words. They are added, any carry above 16 bits is added back into the low 16 bits (repeat if needed), and the result is flipped bit by bit within 16 bits. Given the words as decimal numbers from 0 to 65535, print the checksum as a decimal number.",
        search: "internet checksum",
      },
      {
        id: "pkt-heavy-flow",
        name: { en: "Busiest flow in a capture", ar: "أكثر تدفق ازدحاما في الالتقاط" },
        topic: "data-structures",
        scenario: "A capture lists packets, each with a flow id (one conversation between two hosts) and a size in bytes. To see what loads the link, the analyst wants the flow that carried the most bytes in total, the smaller id on equal totals. Print its id and its total bytes.",
        search: "netflow",
      },
      {
        id: "pkt-burst-window",
        name: { en: "Largest burst in a time window", ar: "أكبر دفعة في نافذة زمنية" },
        topic: "two-pointers",
        scenario: "A microburst is a very short time with many bytes on the wire. Given the arrival time in microseconds and the size of each packet, sorted by time, print the largest total size of packets arriving within any window of W microseconds, a window starting at t covering times t to t+W-1.",
        search: "network congestion",
      },
      {
        id: "pkt-capture-parse",
        name: { en: "Reading packets from a capture", ar: "قراءة الحزم من ملف التقاط" },
        topic: "strings",
        scenario: "A capture file stores IPv4 packets one after another with no separators. In each packet the low 4 bits of the first byte give the header length in 4-byte words, and the third and fourth bytes give the total packet length in bytes as a big-endian number. Given the bytes, print the sum over all packets of total length minus header length.",
        search: "internet protocol",
      },
      {
        id: "pkt-half-open",
        name: { en: "Detecting half-open connections", ar: "كشف الاتصالات نصف المفتوحة" },
        topic: "implementation",
        scenario: "To spot SYN floods, an analyst counts TCP connections that stayed half-open: the server answered with SYN-ACK but no ACK followed it. Given the capture as events (connection id and one of SYN, SYNACK, ACK, in capture order), print how many connections are half-open at the end.",
        search: "syn flood",
      },
    ],
    links: [
      { title: "Wireshark User's Guide", url: "https://www.wireshark.org/docs/wsug_html_chunked/", kind: "read", note: "How to capture and filter packets" },
      { title: "Wireshark Sample Captures", url: "https://wiki.wireshark.org/SampleCaptures", kind: "practice", note: "Real capture files to explore" },
      { title: "RFC 9293: TCP", url: "https://www.rfc-editor.org/rfc/rfc9293", kind: "read", note: "The current TCP specification" },
    ],
  },
  "games/game-ai": {
    skills: [
      {
        id: "ai-grid-path",
        name: { en: "Shortest walk on a game map", ar: "أقصر مسار على خريطة اللعبة" },
        topic: "graphs",
        scenario: "A game character moves on a grid map one step at a time to the cell above, below, left or right, never onto a wall. Given the map, a start cell and a target cell, print the fewest steps needed to reach the target, or -1 if it cannot be reached.",
        search: "pathfinding",
      },
      {
        id: "ai-turn-order",
        name: { en: "Whose turn is it", ar: "دور أي وحدة الآن" },
        topic: "binary-search",
        scenario: "In a turn-based battle each unit i acts at times p_i, 2*p_i, 3*p_i, and so on. Actions at the same time happen in order of unit number. Print the number of the unit that performs the k-th action overall (k may be very large).",
        search: "turn-based game",
      },
      {
        id: "ai-stone-game",
        name: { en: "Can the player to move win", ar: "هل يفوز اللاعب الذي عليه الدور" },
        topic: "dp",
        scenario: "Two players take turns removing stones from a pile, each move removing a number of stones from a given allowed list. A player who cannot move loses. A game AI wants to know if the player to move can force a win with perfect play. Given the allowed list and the pile size, print WIN or LOSE.",
        search: "minimax",
      },
      {
        id: "ai-patrol-time",
        name: { en: "Patrol position at time t", ar: "أين الحارس في الزمن t" },
        topic: "math",
        scenario: "A guard NPC walks along waypoints in a loop: from waypoint 1 to 2, then 2 to 3, and so on to the last one, then back to waypoint 1 and again. Each leg takes a known whole number of seconds, and the guard is at waypoint 1 at time 0. Given the leg times and a time t (up to 10^18), print the number of the waypoint the guard reached most recently, counting a waypoint reached exactly at t.",
        search: "non-player character",
      },
      {
        id: "ai-wave-budget",
        name: { en: "Spawning the most enemies", ar: "استدعاء أكبر عدد من الأعداء" },
        topic: "greedy",
        scenario: "A director AI spends a budget on spawning enemies. There are several enemy types, each with a cost and a limited number available. Print the largest total number of enemies it can spawn without spending more than the budget.",
        search: "video game ai",
      },
    ],
    links: [
      { title: "Introduction to A*", url: "https://www.redblobgames.com/pathfinding/a-star/introduction.html", kind: "read", note: "Visual explanation of pathfinding" },
      { title: "Game Programming Patterns", url: "https://gameprogrammingpatterns.com/", kind: "read", note: "Free book on how game code is organised" },
      { title: "The Nature of Code", url: "https://natureofcode.com/", kind: "project", note: "Simulate behaviour such as steering and flocking" },
    ],
  },
  "games/game-physics": {
    skills: [
      {
        id: "phys-sweep-overlaps",
        name: { en: "Pairs of possibly colliding objects", ar: "أزواج الأجسام المحتمل تصادمها" },
        topic: "sorting",
        scenario: "In the broad phase of a physics engine, objects are reduced to their extent on one axis, an interval. Two objects may collide only if their intervals share at least one point. Given the intervals, print how many pairs of objects may collide.",
        search: "collision detection",
      },
      {
        id: "phys-spatial-grid",
        name: { en: "Pairs checked in a spatial grid", ar: "الأزواج المفحوصة في شبكة مكانية" },
        topic: "data-structures",
        scenario: "Objects in a game world have non-negative integer positions, and the world is divided into square cells of side s. Two objects are tested against each other only if they lie in the same cell. Given the positions, print how many pairs are tested.",
        search: "spatial index",
      },
      {
        id: "phys-tunneling",
        name: { en: "Bullets skipping through thin walls", ar: "رصاصات تعبر الجدران الرقيقة" },
        topic: "math",
        scenario: "A bullet moves right in discrete ticks: at tick k (0, 1, 2, ...) it is at x0 + k*v. A thin wall is the interval [l, r] to the right of x0. The bullet hits a wall only if one of its sampled positions lies inside the interval. Given x0, v and the walls, print how many walls the bullet skips without ever hitting.",
        search: "collision detection",
      },
      {
        id: "phys-elastic-balls",
        name: { en: "Bouncing balls on a line", ar: "كرات ترتد على خط مستقيم" },
        topic: "sorting",
        scenario: "Identical balls sit at distinct integer positions on a line, each moving left or right at speed 1. When two balls meet they bounce elastically and swap directions. Given the starting positions and directions in input order and a whole number of seconds T, print every ball's position after T seconds, in input order.",
        search: "elastic collision",
      },
      {
        id: "phys-fixed-step",
        name: { en: "Fixed timestep game loop", ar: "حلقة لعبة بخطوة زمنية ثابتة" },
        topic: "implementation",
        scenario: "A game loop runs physics in fixed steps of dt milliseconds. After each frame, its duration is added to a time bank; then, while the bank holds at least dt, a physics step runs and dt is removed, but at most m steps per frame: if more would be needed, only m run and the bank is emptied. Given the frame durations, print the total number of steps.",
        search: "video game programming",
      },
    ],
    links: [
      { title: "Fix Your Timestep!", url: "https://gafferongames.com/post/fix_your_timestep/", kind: "read", note: "Why game loops use fixed steps" },
      { title: "Gaffer On Games", url: "https://gafferongames.com/", kind: "read", note: "Articles on physics and networking for games" },
      { title: "The Nature of Code", url: "https://natureofcode.com/", kind: "project", note: "Forces, motion and collisions in code" },
      { title: "Box2D Documentation", url: "https://box2d.org/documentation/", kind: "read", note: "How a real 2D physics engine is built" },
    ],
  },
  "games/procedural-generation": {
    skills: [
      {
        id: "pcg-seed-jump",
        name: { en: "Jumping ahead in a seeded generator", ar: "القفز في مولد أرقام ذي بذرة" },
        topic: "number-theory",
        scenario: "Many games build a world from a seed with a generator x -> (a*x + c) mod m, so the same seed gives the same world. To jump to the n-th number without generating all those before it, print x_n for a given seed x_0 (n up to 10^18).",
        search: "linear congruential generator",
      },
      {
        id: "pcg-cave-rule",
        name: { en: "Growing caves with a cellular rule", ar: "بناء الكهوف بقاعدة خلوية" },
        topic: "implementation",
        scenario: "A cave map is a grid of walls (1) and floor (0). In each step every cell becomes a wall if at least 5 of its 8 neighbours are walls, otherwise floor; cells beyond the border count as walls, and all cells change at once. Given the grid and k steps, print how many wall cells remain.",
        search: "cellular automaton",
      },
      {
        id: "pcg-room-merge",
        name: { en: "Merging overlapping rooms", ar: "دمج الغرف المتداخلة" },
        topic: "data-structures",
        scenario: "A dungeon generator drops rectangular rooms on a grid. Rooms that share at least one cell are joined into one area, and so are rooms linked through a chain of such overlaps. Given the rectangles, print how many separate areas the dungeon has.",
        search: "procedural generation",
      },
      {
        id: "pcg-loot-roll",
        name: { en: "Which item drops for a roll", ar: "أي غنيمة تسقط لرمية" },
        topic: "binary-search",
        scenario: "A loot table lists items with integer weights. To drop an item the game rolls an integer from 0 to W-1, where W is the total weight; the first item takes the first weight-many values of the range, the second item the next ones, and so on. Given the weights and the rolls, print the item number (from 1) for every roll.",
        search: "fitness proportionate selection",
      },
      {
        id: "pcg-tile-rules",
        name: { en: "Counting valid tile rows", ar: "عد صفوف البلاط الصالحة" },
        topic: "dp",
        scenario: "A level generator lays n tiles in a row. A table says which tile type may stand directly to the right of which, and the same table applies at every position. Print the number of different rows of n tiles that obey the table, modulo 1000000007.",
        search: "wave function collapse",
      },
    ],
    links: [
      { title: "Red Blob Games", url: "https://www.redblobgames.com/", kind: "read", note: "Interactive guides on maps and grids" },
      { title: "Procedural Content Generation in Games", url: "https://www.pcgbook.com/", kind: "read", note: "Free book on generating game content" },
      { title: "Wave Function Collapse", url: "https://github.com/mxgmn/WaveFunctionCollapse", kind: "project", note: "The tile generator algorithm with examples" },
      { title: "The Book of Shaders", url: "https://thebookofshaders.com/", kind: "practice", note: "Generate patterns and noise on the GPU" },
    ],
  },
  "games/graphics": {
    skills: [
      {
        id: "gfx-triangle-pixels",
        name: { en: "Pixels inside a triangle", ar: "البكسلات داخل مثلث" },
        topic: "math",
        scenario: "A rasteriser draws a triangle on a pixel grid, where each pixel is an integer point. A pixel is lit when its point is inside the triangle or on its border. Given the three corners (integer coordinates, not on one line), print how many pixels are lit.",
        search: "rasterisation",
      },
      {
        id: "gfx-visible-sprites",
        name: { en: "Visible pixels of overlapping sprites", ar: "البكسلات الظاهرة للعناصر المتداخلة" },
        topic: "data-structures",
        scenario: "A 2D game draws sprites that are horizontal segments on one screen row, each with a distinct depth; at every pixel the sprite with the smallest depth is the visible one. Given the segments and depths, print for every sprite how many of its pixels are visible.",
        search: "z-buffering",
      },
      {
        id: "gfx-atlas-height",
        name: { en: "Height of a sprite atlas", ar: "ارتفاع أطلس العناصر" },
        topic: "greedy",
        scenario: "A texture atlas packs sprites in rows like shelves: sprites go from left to right in the given order, and when the next sprite does not fit in the remaining width of the row of width W, a new row starts below. A row is as tall as its tallest sprite. Print the total height of the atlas.",
        search: "texture atlas",
      },
      {
        id: "gfx-lod-level",
        name: { en: "Choosing the level of detail", ar: "اختيار مستوى التفصيل" },
        topic: "binary-search",
        scenario: "To save time, a renderer draws far objects with simpler models. Distance thresholds t_1 < t_2 < ... < t_k split distances into levels, and the level of an object is the number of thresholds that are at most its distance. Given the thresholds and the object distances, print the level of every object.",
        search: "level of detail",
      },
      {
        id: "gfx-mip-memory",
        name: { en: "Memory of a mipmap chain", ar: "ذاكرة سلسلة mipmap" },
        topic: "implementation",
        scenario: "A mipmap chain stores a texture and then smaller copies, each with width and height halved (rounding down, never below 1), until a 1x1 image is stored. Every pixel needs 4 bytes. Given the width and height of the base image, print the total bytes of the whole chain.",
        search: "mipmap",
      },
    ],
    links: [
      { title: "LearnOpenGL", url: "https://learnopengl.com/", kind: "practice", note: "Step by step introduction to rendering" },
      { title: "Ray Tracing in One Weekend", url: "https://raytracing.github.io/", kind: "project", note: "Write a ray tracer from scratch" },
      { title: "Scratchapixel", url: "https://www.scratchapixel.com/", kind: "read", note: "The mathematics behind computer graphics" },
      { title: "Tiny Renderer", url: "https://github.com/ssloy/tinyrenderer/wiki", kind: "project", note: "Build a software renderer in few lines" },
    ],
  },
  "data/sql-databases": {
    skills: [
      {
        id: "sql-merge-join",
        name: { en: "Size of a join result", ar: "حجم نتيجة الربط" },
        topic: "two-pointers",
        scenario: "A database joins two tables on a key by reading both sorted key columns side by side. Rows with equal keys are paired in every possible way. Given the two sorted lists of keys, print the number of rows in the join result.",
        search: "sort-merge join",
      },
      {
        id: "sql-btree-levels",
        name: { en: "Levels in an index tree", ar: "عدد مستويات شجرة الفهرس" },
        topic: "math",
        scenario: "A B-tree index keeps its keys in leaf nodes that hold up to f keys each; every inner node points to at most f children. Given the number of keys n and f, print the smallest number of levels the tree needs, where the leaf level counts as one and a single node is one level.",
        search: "b-tree",
      },
      {
        id: "sql-key-diff",
        name: { en: "Smallest set of row changes", ar: "أقل عدد من تغييرات الصفوف" },
        topic: "dp",
        scenario: "A sync tool compares the ordered key lists of a table in two databases. It can only delete one key from the first list or insert one key into it at a time, to make the first list identical to the second. Print the smallest number of such changes.",
        search: "diff utility",
      },
      {
        id: "sql-deadlock",
        name: { en: "Transactions stuck in a deadlock", ar: "معاملات عالقة في deadlock" },
        topic: "graphs",
        scenario: "A database finds deadlocks with a wait-for graph. Each transaction waits for at most one other transaction, the holder of the lock it needs. Transactions on a cycle of waiting are stuck forever. Given whom each transaction waits for (0 for nobody), print how many transactions lie on a cycle.",
        search: "deadlock",
      },
      {
        id: "sql-top-orders",
        name: { en: "Top orders per customer", ar: "أعلى الطلبات لكل عميل" },
        topic: "sorting",
        scenario: "A report shows for every customer their k largest orders, then adds up all the amounts shown. Given the orders as customer id and amount, print the sum of the amounts shown. A customer with fewer than k orders shows all of them.",
        search: "window function",
      },
    ],
    links: [
      { title: "SQLBolt", url: "https://sqlbolt.com/", kind: "practice", note: "Interactive SQL lessons" },
      { title: "SQL Murder Mystery", url: "https://mystery.knightlab.com/", kind: "practice", note: "Solve a crime using SQL queries" },
      { title: "Use The Index, Luke", url: "https://use-the-index-luke.com/", kind: "read", note: "How indexes and query plans work" },
      { title: "Let's Build a Simple Database", url: "https://cstack.github.io/db_tutorial/", kind: "project", note: "Write a small database in C" },
    ],
  },
  "data/data-analysis": {
    skills: [
      {
        id: "da-running-median",
        name: { en: "Median after every reading", ar: "الوسيط بعد كل قراءة" },
        topic: "data-structures",
        scenario: "A sensor dashboard shows the median of all readings so far after each new reading; for an even count it shows the lower of the two middle values. Given the readings in arrival order, print the sum of all the medians shown.",
        search: "median",
      },
      {
        id: "da-iqr-outliers",
        name: { en: "Finding outliers with quartiles", ar: "إيجاد القيم الشاذة بالربعيات" },
        topic: "sorting",
        scenario: "Sort the n values. Let Q1 be the value at index floor((n-1)/4) and Q3 the value at index floor(3*(n-1)/4), counting from 0, and IQR = Q3 - Q1. A value x is an outlier if 2x < 2*Q1 - 3*IQR or 2x > 2*Q3 + 3*IQR. Print the number of outliers.",
        search: "interquartile range",
      },
      {
        id: "da-best-stretch",
        name: { en: "Best stretch of days", ar: "أفضل فترة أيام" },
        topic: "dp",
        scenario: "A shop records the change in profit for each day, positive or negative. The owner looks for the best stretch of consecutive days, at least one day long, whose total change is the largest. Given the daily changes, print that largest total.",
        search: "maximum subarray problem",
      },
      {
        id: "da-histogram-bin",
        name: { en: "Most crowded histogram bin", ar: "أكثر خانات المدرج ازدحاما" },
        topic: "implementation",
        scenario: "A histogram puts each value v into the bin with number floor(v / w), starting at 0. Given the non-negative integer values and w, print the starting value (bin number times w) of the bin that holds the most values; on equal counts, print the smaller one.",
        search: "histogram",
      },
      {
        id: "da-rank-disagree",
        name: { en: "Pairs where two rankings disagree", ar: "أزواج يختلف فيها الترتيبان" },
        topic: "data-structures",
        scenario: "Two judges rank the same n items. Two items are in disagreement when one judge puts the first above the second and the other judge puts it below. Given each judge's list of item numbers from best to worst, print the number of pairs of items on which the judges disagree.",
        search: "kendall tau distance",
      },
    ],
    links: [
      { title: "Kaggle Learn: Pandas", url: "https://www.kaggle.com/learn/pandas", kind: "practice", note: "Short exercises on data manipulation" },
      { title: "Python Data Science Handbook", url: "https://jakevdp.github.io/PythonDataScienceHandbook/", kind: "read", note: "Free book on NumPy, pandas and plotting" },
      { title: "Think Stats", url: "https://greenteapress.com/wp/think-stats-2e/", kind: "read", note: "Free statistics book using Python" },
      { title: "Seeing Theory", url: "https://seeing-theory.brown.edu/", kind: "read", note: "Visual introduction to statistics" },
    ],
  },
  "data/data-pipelines": {
    skills: [
      {
        id: "pipe-dedup-window",
        name: { en: "Dropping duplicate events", ar: "إسقاط الأحداث المكررة" },
        topic: "data-structures",
        scenario: "A stream processor accepts an event unless an event with the same id was accepted less than w seconds earlier; dropped events do not restart that window. Given the events as (time, id) pairs sorted by time, print how many events are accepted.",
        search: "event stream processing",
      },
      {
        id: "pipe-microbatch",
        name: { en: "Counting micro-batches", ar: "عد الدفعات الصغيرة" },
        topic: "implementation",
        scenario: "A producer groups records into batches before sending them. A batch is sent when it holds B records, or when w milliseconds have passed since its first record arrived, whichever comes first; a record arriving exactly then starts the next batch. Given the arrival times of the records, print how many batches are sent.",
        search: "batch processing",
      },
      {
        id: "pipe-lineage-impact",
        name: { en: "Datasets hit by a faulty source", ar: "مجموعات بيانات تتأثر بمصدر خاطئ" },
        topic: "graphs",
        scenario: "A data team tracks which dataset is built from which. If a source dataset has an error, every dataset built from it directly or indirectly is affected. Given the 'built from' links and the faulty dataset, print how many other datasets are affected.",
        search: "data lineage",
      },
      {
        id: "pipe-merge-shards",
        name: { en: "The m-th event across shards", ar: "الحدث رقم m عبر الأجزاء" },
        topic: "binary-search",
        scenario: "A log is split over k shards, each already sorted by timestamp. An analyst wants the m-th smallest timestamp of the whole log without merging all shards; equal timestamps count separately. Given the shards and m, print that timestamp.",
        search: "merge algorithm",
      },
      {
        id: "pipe-compaction-cost",
        name: { en: "Cheapest way to merge files", ar: "أرخص طريقة لدمج الملفات" },
        topic: "greedy",
        scenario: "A storage engine merges sorted files; merging two files of sizes a and b costs a + b and produces one file of size a + b. All files must end up as one file. Given the file sizes, print the smallest possible total cost.",
        search: "log-structured merge-tree",
      },
    ],
    links: [
      { title: "Data Engineering Zoomcamp", url: "https://github.com/DataTalksClub/data-engineering-zoomcamp", kind: "project", note: "Free course that builds a full pipeline" },
      { title: "Apache Kafka Introduction", url: "https://kafka.apache.org/intro/", kind: "read", note: "What event streaming is and how Kafka works" },
      { title: "Streaming 101", url: "https://www.oreilly.com/radar/the-world-beyond-batch-streaming-101/", kind: "read", note: "Core ideas of stream processing" },
      { title: "Apache Spark Quick Start", url: "https://spark.apache.org/docs/latest/quick-start.html", kind: "practice", note: "Process data sets with a first Spark program" },
    ],
  },
  "embedded/microcontrollers": {
    skills: [
      {
        id: "mcu-port-bits",
        name: { en: "Setting and clearing port bits", ar: "ضبط بتات المنفذ ومسحها" },
        topic: "implementation",
        scenario: "A microcontroller port is a 32-bit register, with bit 0 the lowest. A program applies operations in order: SET i turns bit i on, CLEAR i turns it off, TOGGLE i flips it. Starting from 0, print the register value as an unsigned decimal number after all operations.",
        search: "bit manipulation",
      },
      {
        id: "mcu-button-debounce",
        name: { en: "Debouncing a button", ar: "تصفية ارتداد الزر" },
        topic: "two-pointers",
        scenario: "A button sampled every millisecond gives noisy readings of 0 and 1. The firmware keeps a stored state, starting at 0, and flips it only when the last k readings are all equal to the opposite value. Given the readings, print how many times the stored state changes.",
        search: "switch bounce",
      },
      {
        id: "mcu-prescaler",
        name: { en: "Choosing a timer prescaler", ar: "اختيار مقسم المؤقت" },
        topic: "math",
        scenario: "A 16-bit timer counts clock ticks after a prescaler p divides the clock. To fire every T milliseconds at clock frequency f Hz it needs floor(f * T / (1000 * p)) counts, and the timer can hold at most 65536. Given f, T and a list of allowed prescalers, print the smallest allowed p that fits, or -1.",
        search: "prescaler",
      },
      {
        id: "mcu-uart-ring",
        name: { en: "Bytes lost in a ring buffer", ar: "بايتات ضائعة في مخزن حلقي" },
        topic: "data-structures",
        scenario: "A UART interrupt stores each received byte in a ring buffer of capacity c, and the main loop reads bytes out. A byte that arrives while the buffer is full is lost. Given events, W for a byte received and R for the main loop reading one stored byte (nothing happens if it is empty), print how many bytes are lost.",
        search: "circular buffer",
      },
      {
        id: "mcu-stack-usage",
        name: { en: "Worst-case stack use", ar: "أسوأ استهلاك للمكدس" },
        topic: "dp",
        scenario: "To check that a program cannot overflow its stack, engineers use the call graph. Each function uses a known number of stack bytes while it runs, and a call adds the callee's use on top of the caller's. There is no recursion. Given the sizes and the calls, print the largest stack use of any chain of calls starting at function 1.",
        search: "call stack",
      },
    ],
    links: [
      { title: "Arduino Docs: Learn", url: "https://docs.arduino.cc/learn/", kind: "read", note: "Official tutorials from first blink to interrupts" },
      { title: "Wokwi", url: "https://wokwi.com/", kind: "practice", note: "Simulate Arduino and ESP32 projects in the browser" },
      { title: "The Embedded Rust Book", url: "https://docs.rust-embedded.org/book/", kind: "read", note: "Firmware programming close to the hardware" },
      { title: "Raspberry Pi Pico Documentation", url: "https://www.raspberrypi.com/documentation/microcontrollers/", kind: "project", note: "Getting started guides for a cheap board" },
    ],
  },
  "embedded/sensors-signals": {
    skills: [
      {
        id: "sig-beat-count",
        name: { en: "Counting heartbeats", ar: "عد نبضات القلب" },
        topic: "greedy",
        scenario: "A pulse sensor gives samples in order. Scanning from the first one, a sample is a beat when its value is at least H and the previous beat, if any, was at least d samples earlier. Given the samples, print the number of beats.",
        search: "heart rate monitor",
      },
      {
        id: "sig-peak-hold",
        name: { en: "Peak hold over a window", ar: "الاحتفاظ بالقمة ضمن نافذة" },
        topic: "data-structures",
        scenario: "A level meter shows the highest reading among the last w samples. Starting at the w-th sample, there is one window ending at each position. Given the samples in order, print the sum of the maximum of every window.",
        search: "moving average",
      },
      {
        id: "sig-crc8",
        name: { en: "CRC-8 checksum of a message", ar: "مجموع CRC-8 لرسالة" },
        topic: "math",
        scenario: "Sensors on a serial bus often append a CRC-8 to their data. It starts at 0; for each data byte, XOR the byte into the register, then 8 times: if the top bit (value 128) is set, shift left by one, keep the low 8 bits and XOR with 7, otherwise just shift left and keep the low 8 bits. Print the final register value.",
        search: "cyclic redundancy check",
      },
      {
        id: "sig-sample-clash",
        name: { en: "When two sensors sample together", ar: "متى يقيس حساسان معا" },
        topic: "number-theory",
        scenario: "Two sensors share a bus. Sensor A samples at times a0, a0+pa, a0+2*pa, ... in milliseconds and sensor B at b0, b0+pb, b0+2*pb, ... A clash is an instant when both sample. Given the starts, the periods and a limit T, print how many clash instants lie between 0 and T, both included.",
        search: "chinese remainder theorem",
      },
      {
        id: "sig-calibration",
        name: { en: "Finding the calibration segment", ar: "إيجاد قطعة المعايرة" },
        topic: "binary-search",
        scenario: "A sensor is calibrated at known points: a sorted table of raw ADC values. To convert a reading, the firmware finds the largest table entry that is not above it and uses the segment starting there. Given the table and the readings, print for each reading the position of that entry (from 1), or 0 if the reading is below the first entry.",
        search: "analog-to-digital converter",
      },
    ],
    links: [
      { title: "The Scientist and Engineer's Guide to DSP", url: "https://www.dspguide.com/", kind: "read", note: "Free book on signal processing" },
      { title: "Kalman Filter Tutorial", url: "https://kalmanfilter.net/", kind: "read", note: "Gentle explanation with numeric examples" },
      { title: "Think DSP", url: "https://greenteapress.com/wp/think-dsp/", kind: "project", note: "Learn signals by writing Python code" },
      { title: "Wokwi", url: "https://wokwi.com/", kind: "practice", note: "Try sensors and ADC reads in a simulator" },
    ],
  },
  "embedded/robotics": {
    skills: [
      {
        id: "rob-dead-reckoning",
        name: { en: "Dead reckoning from commands", ar: "تقدير الموقع من الأوامر" },
        topic: "implementation",
        scenario: "A robot starts at (0,0) facing north on a grid. Commands are F n (drive n cells forward), L and R (turn 90 degrees left or right in place). Its position is computed only from the commands, as in dead reckoning. Given the commands, print the squared distance of the final position from the start, x*x + y*y.",
        search: "dead reckoning",
      },
      {
        id: "rob-rail-pickup",
        name: { en: "Shortest distance for pickup trips", ar: "أقل مسافة لرحلات النقل" },
        topic: "greedy",
        scenario: "A robot on a straight rail starts at the depot, position 0. Boxes lie at positive positions on the rail. In one trip it can carry at most c boxes and then returns to the depot. Print the least total distance it must drive to bring all boxes to the depot.",
        search: "automated guided vehicle",
      },
      {
        id: "rob-terrain-cost",
        name: { en: "Cheapest route over terrain", ar: "أرخص طريق عبر التضاريس" },
        topic: "dp",
        scenario: "A rover crosses a terrain grid from the top-left cell to the bottom-right cell, moving only right or down. Entering a cell costs the energy written in it; the start cell is free. Print the smallest total energy of a route.",
        search: "motion planning",
      },
      {
        id: "rob-min-speed",
        name: { en: "Slowest speed that meets a deadline", ar: "أبطأ سرعة تحقق الموعد" },
        topic: "binary-search",
        scenario: "A delivery robot passes n corridors, corridor i being len_i metres long. At an integer speed s metres per minute it spends ceil(len_i / s) whole minutes in corridor i, since its controller works in whole-minute ticks. Print the smallest integer speed for which the total time is at most H minutes.",
        search: "mobile robot",
      },
      {
        id: "rob-lidar-gap",
        name: { en: "Widest gap in a lidar scan", ar: "أوسع فجوة في مسح ليدار" },
        topic: "two-pointers",
        scenario: "A robot reads a lidar scan of n distances in consecutive directions. It steers into the widest gap: the longest run of consecutive readings that are all at least D. Print the length of that run, or 0 if there is none.",
        search: "lidar",
      },
    ],
    links: [
      { title: "Modern Robotics", url: "https://modernrobotics.northwestern.edu/nu-gm-book-resource/foundations-of-robot-motion/", kind: "read", note: "Free textbook and videos on robot motion" },
      { title: "ROS 2 Tutorials", url: "https://docs.ros.org/en/humble/Tutorials.html", kind: "practice", note: "Official tutorials for the robot operating system" },
      { title: "PythonRobotics", url: "https://github.com/AtsushiSakai/PythonRobotics", kind: "project", note: "Code samples for localization and planning" },
    ],
  },
  "systems/operating-systems": {
    skills: [
      {
        id: "os-lowest-fd",
        name: { en: "Which file descriptor open returns", ar: "رقم واصف الملف الذي يعيده open" },
        topic: "data-structures",
        scenario: "On Unix, open() returns the smallest file descriptor number that is not in use. Numbers start at 0, and 0, 1 and 2 are already open. Given a sequence of operations, open or close k (k is an open descriptor), print the number returned by every open.",
        search: "file descriptor",
      },
      {
        id: "os-page-opt",
        name: { en: "Page faults with perfect knowledge", ar: "أخطاء الصفحات بمعرفة كاملة" },
        topic: "greedy",
        scenario: "A virtual-memory system has f frames. Referencing a page that is not in memory causes a page fault and loads it; if all frames are full, one resident page is evicted first. Knowing the whole reference string in advance, evict the page whose next use is farthest away (or never). Print the number of page faults.",
        search: "page replacement algorithm",
      },
      {
        id: "os-kill-subtree",
        name: { en: "Processes killed with their parent", ar: "العمليات التي تموت مع الأب" },
        topic: "graphs",
        scenario: "Processes form a tree: every process except process 1 has a parent. Killing a process also kills all its descendants. For each question giving a process id, print how many processes die.",
        search: "process group",
      },
      {
        id: "os-buddy-blocks",
        name: { en: "Requests served by a buddy allocator", ar: "الطلبات التي يلبيها مخصص الذاكرة التوأم" },
        topic: "implementation",
        scenario: "A buddy allocator manages 2^k units of memory. A request for s units gets a block of the smallest power of two that is at least s, placed at the lowest address that is a multiple of the block size and completely free. Nothing is ever freed. Given the requests, print how many are served.",
        search: "buddy memory allocation",
      },
      {
        id: "os-page-table-pages",
        name: { en: "Pages used by a page table", ar: "صفحات جدول الصفحات" },
        topic: "math",
        scenario: "A process uses m consecutive virtual pages starting from page 0. A multi-level page table has levels in which every table page holds e entries; the bottom level has one entry per mapped page, each higher level one entry per table page below it, up to a single top page. Print the total number of table pages.",
        search: "page table",
      },
    ],
    links: [
      { title: "Operating Systems: Three Easy Pieces", url: "https://pages.cs.wisc.edu/~remzi/OSTEP/", kind: "read", note: "Free book on how an OS works" },
      { title: "OSDev Wiki", url: "https://wiki.osdev.org/", kind: "project", note: "Everything needed to write your own OS" },
      { title: "Writing an OS in Rust", url: "https://os.phil-opp.com/", kind: "project", note: "Build a small kernel step by step" },
      { title: "xv6 Teaching Operating System", url: "https://pdos.csail.mit.edu/6.828/2023/xv6.html", kind: "practice", note: "Read and extend a small real kernel" },
    ],
  },
  "systems/compilers": {
    skills: [
      {
        id: "cc-longest-match",
        name: { en: "Lexing with the longest match", ar: "التحليل المعجمي بأطول تطابق" },
        topic: "strings",
        scenario: "A lexer reads source text and always takes the longest token that matches at the current position. The tokens are a list of fixed strings, such as if, = and ==. A character that starts no token is skipped. Given the token list and the text, print the number of tokens found.",
        search: "lexical analysis",
      },
      {
        id: "cc-constant-fold",
        name: { en: "Folding a constant expression", ar: "حساب تعبير ثابت" },
        topic: "implementation",
        scenario: "A compiler folds a constant expression made of non-negative integers, +, *, and parentheses, where * binds tighter than +, with no spaces. All arithmetic is exact modulo 1000000007. Given the expression, print its value.",
        search: "constant folding",
      },
      {
        id: "cc-live-registers",
        name: { en: "Registers needed for live variables", ar: "المسجلات اللازمة للمتغيرات الحية" },
        topic: "sorting",
        scenario: "In a function, each variable is live from the instruction where it is first set to the instruction of its last use, both included. Two variables live at the same instruction cannot share a CPU register. Given the live ranges, print the smallest number of registers needed.",
        search: "register allocation",
      },
      {
        id: "cc-unused-functions",
        name: { en: "Removing unused functions", ar: "حذف الدوال غير المستخدمة" },
        topic: "graphs",
        scenario: "A linker drops functions that can never be called. Starting from main, function 1, every function called directly or through other calls is kept and the rest is removed. Given the list of calls, print how many functions are removed.",
        search: "dead-code elimination",
      },
      {
        id: "cc-instruction-cover",
        name: { en: "Covering operations with instructions", ar: "تغطية العمليات بتعليمات الآلة" },
        topic: "dp",
        scenario: "An instruction selector covers a sequence of IR operations, written as a string of letters, with machine instructions. Each instruction matches one pattern string and has a cost, and may be used any number of times. Print the smallest total cost of covering the whole sequence with consecutive non-overlapping patterns, or -1 if impossible.",
        search: "instruction selection",
      },
    ],
    links: [
      { title: "Crafting Interpreters", url: "https://craftinginterpreters.com/", kind: "project", note: "Build two complete interpreters" },
      { title: "Writing a C Compiler", url: "https://norasandler.com/2017/11/29/Write-a-Compiler.html", kind: "project", note: "Compile C step by step" },
      { title: "LLVM Tutorial: Kaleidoscope", url: "https://llvm.org/docs/tutorial/", kind: "practice", note: "Make a small language with LLVM" },
      { title: "Compiler Explorer", url: "https://godbolt.org/", kind: "practice", note: "See the assembly a compiler produces" },
    ],
  },
  "systems/filesystems": {
    skills: [
      {
        id: "fs-inode-blocks",
        name: { en: "Blocks used by a file", ar: "الكتل التي يستخدمها الملف" },
        topic: "math",
        scenario: "In a classic Unix file system an inode points to 12 data blocks directly and to one indirect block that holds k more pointers. File data takes whole blocks of s bytes, the last one possibly partly used. Given s, k and a file size in bytes (which always fits), print the total number of blocks used, counting the indirect block when it is needed.",
        search: "inode",
      },
      {
        id: "fs-free-runs",
        name: { en: "Longest free run after merging", ar: "أطول مساحة حرة بعد الدمج" },
        topic: "sorting",
        scenario: "After files are deleted, a file system lists free extents, each a first block and a length. Extents that touch or overlap are merged into one. Given the list, print the length of the longest free run after merging.",
        search: "file system fragmentation",
      },
      {
        id: "fs-journal-replay",
        name: { en: "Replaying a journal after a crash", ar: "إعادة تنفيذ السجل بعد الانهيار" },
        topic: "implementation",
        scenario: "A journaling file system writes records BEGIN t, WRITE t b v (block b gets value v) and COMMIT t to its log. After a crash it replays, in log order, only the writes of transactions that have a COMMIT record; all blocks start at 0. Given the log and a block number, print that block's value after recovery.",
        search: "journaling file system",
      },
      {
        id: "fs-du-size",
        name: { en: "Counting large directories", ar: "عد المجلدات الكبيرة" },
        topic: "graphs",
        scenario: "The du command reports a directory's size as the total size of all files inside it and its subdirectories. The tree is given by parent links, and every node is a directory or a file with a size. Print how many directories have a total size of at least X.",
        search: "du unix",
      },
      {
        id: "fs-snapshot-pick",
        name: { en: "Finding the snapshot to restore", ar: "إيجاد اللقطة المطلوب استعادتها" },
        topic: "binary-search",
        scenario: "A copy-on-write file system keeps snapshots taken at increasing times. To restore a file as it was at time t, the system uses the latest snapshot taken at or before t. Given the snapshot times and queries, print for each query the number of that snapshot (from 1), or 0 if none exists.",
        search: "copy-on-write",
      },
    ],
    links: [
      { title: "OSTEP: File Systems", url: "https://pages.cs.wisc.edu/~remzi/OSTEP/", kind: "read", note: "Chapters on inodes, journaling and crash recovery" },
      { title: "ext4 Documentation", url: "https://docs.kernel.org/filesystems/ext4/index.html", kind: "read", note: "How a real Linux file system is laid out" },
      { title: "SQLite File Format", url: "https://www.sqlite.org/fileformat.html", kind: "read", note: "A well documented on-disk format" },
      { title: "Let's Build a Simple Database", url: "https://cstack.github.io/db_tutorial/", kind: "project", note: "Write pages and a B-tree to disk yourself" },
    ],
  },
};
