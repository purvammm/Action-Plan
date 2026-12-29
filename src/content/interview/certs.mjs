// Optional certification pages (#/interview/certs and #/interview/certs/:code).
// Facts were checked on 29 December 2026 against the official pages listed in
// each exam's `sources`; secondary sources are labelled as such. Every Java
// program in the 1Z0-831 questions was run on JDK 25 (Corretto 25.0.5.1) with
// `java File.java`, and every Spring claim in the 2V0-72.22 questions was run
// against Spring Boot 4.2.1 (Framework 7.1.1, Security 7.2.1).

const CHECKED = '2026-12-29';

export default {
  intro: `Neither certificate is needed for the back-end roles this course prepares you for. Product companies in India and in Europe decide on interviews: the code you write and explain, the trade-offs you defend and the projects you walk through. Treat both exams as optional extras, paid for only if one of these applies to you:

- Your employer or a client asks for the certificate, or pays the fee.
- You want a fixed date that forces you to learn the language rules thoroughly. 1Z0-831 tests corners of Java 25 that this course does not teach, such as the module system, serialisation and localisation.
- You want an extra line on your CV while your portfolio is still thin.

The two fees are the course's only optional spending: about US$245 for 1Z0-831 and US$250 for 2V0-72.22, before tax and currency conversion. If you take one, take 1Z0-831 after [Module 1](#/learn/m01). 2V0-72.22 tests Spring versions that are out of open-source support, so it rewards knowledge that this course labels legacy; read its status below before you pay.

The practice tests on this page are original questions written in the style of each exam's published objectives. They are not exam questions and do not come from any exam.`,

  exams: [
    {
      code: '1Z0-831',
      title: 'Java SE 25 Developer Professional',
      provider: 'Oracle',
      fits: 'Module 1',
      format: `Oracle's exam page on MyLearn lists these details:

| Item | Value |
|---|---|
| Questions | 50, multiple choice |
| Time | 120 minutes |
| Passing score | 68% |
| Delivery | Proctored online, booked and taken through Oracle MyLearn |
| Result | Shown on screen at the end; the detailed score report is in Oracle CertView |
| Credential | Oracle Certified Professional: Java SE 25 Developer |

You need government-issued identification and a computer that meets Oracle's system requirements. Check-in starts 30 minutes before the exam, and you can reschedule up to 24 hours before the appointment. No earlier certificate is required: passing this one exam earns the credential. Oracle's recommended training is the learning path *Become a Java SE 25 Developer* (a 40-hour video course with skill checks and a practice exam), which is part of an Oracle University subscription.

Oracle publishes ten topic areas, each with detailed objectives, but **no weights**, so the table below shows none. The objectives name features added since Java 21: flexible constructor bodies, unnamed variables, module import declarations, compact source files and instance \`main\` methods, gather operations on streams, and scoped values. The course column shows where Module 1 teaches each area; three areas are not taught in this course.`,
      domains: [
        { name: 'Handling Date, Time, Text, Numeric and Boolean Values · course: [1.5](#/learn/m01/l1-5) (date-time, `BigDecimal`)', weight: '' },
        { name: 'Implementing Program Flow Control Using Decision and Looping Constructs · course: [1.2](#/learn/m01/l1-2) (`switch` and patterns)', weight: '' },
        { name: 'Applying Object-Oriented Principles in Java Programs · course: [1.2](#/learn/m01/l1-2), [1.3](#/learn/m01/l1-3)', weight: '' },
        { name: 'Implementing Exception Handling in Java Applications · course: [1.5](#/learn/m01/l1-5)', weight: '' },
        { name: 'Using Arrays and Collections to Store and Retrieve Data · course: [1.3](#/learn/m01/l1-3)', weight: '' },
        { name: 'Processing Data Using Streams and Lambda Expressions · course: [1.4](#/learn/m01/l1-4)', weight: '' },
        { name: 'Packaging and Deploying Java Code · course: [1.1](#/learn/m01/l1-1) (source launch only; modules, jars and `jlink` are not taught)', weight: '' },
        { name: 'Implementing Multithreading for Concurrent Code Execution · course: [1.6](#/learn/m01/l1-6), [1.7](#/learn/m01/l1-7)', weight: '' },
        { name: 'Performing Input and Output Operations Using the Java I/O API · not taught in this course', weight: '' },
        { name: 'Developing Applications with Localization Support · not taught in this course', weight: '' },
      ],
      price: `#### Price

Oracle shows the price only after you sign in, and its India order form also needs a sign-in, so no official rupee price could be read on 29 December 2026. These are the last verified figures:

- **US$245**, plus tax depending on your location, on the exam page of Boyarsky and Selikoff's study guide (secondary). ExamClouds (8 December 2026, secondary) also gives US$245 for the US and says the price differs by country.
- **About ₹20,567 plus 18% GST** per attempt (about ₹24,269 in total), from an Indian voucher reseller's guide dated 15 December 2026 (secondary). MyExamCloud gave the same ₹20,567 for the Java SE 21 exam in September 2024. Treat the rupee figure as an estimate until you see the quote for your own order.

How buying works in India, from Oracle's own pages: card payments are disabled for India. You order an *Oracle Technology Exam Subscription*, which is one single-use exam, through Oracle University's web form; the form shows the price, and you pay by bank transfer. Oracle says the final price follows the date of the quote it sends. A purchased exam must be taken within six months. Because each purchase covers one sitting, a retake means buying again.`,
      status: `#### Status on 29 December 2026

**Active.** MyLearn marks the exam as active and open for online booking, and links it to the learning path above. It is Oracle's newest Java exam: dev.java's certification overview (updated 16 May 2026) calls it the most recent one available and noted that books were not yet published. Wiley has since published Boyarsky and Selikoff's *OCP Oracle Certified Professional Java SE 25 Developer Study Guide*. No retirement date is published. The Java 21 exam, 1Z0-830, has the same format and is still offered; choose it only if your study material targets Java 21, because study material must match the exam version.`,
      sources: [
        { title: 'Oracle MyLearn: Exam 1Z0-831, Java SE 25 Developer Professional', url: 'https://mylearn.oracle.com/ou/exam/java-se-25-developer-professional-1z0-831/105037/161532/270890', checked: CHECKED },
        { title: 'Oracle MyLearn: Become a Java SE 25 Developer (learning path)', url: 'https://mylearn.oracle.com/ou/learning-path/become-a-java-se-25-developer/161648', checked: CHECKED },
        { title: 'Oracle India: Oracle Certification', url: 'https://www.oracle.com/in/education/certification/', checked: CHECKED },
        { title: 'Oracle India: Purchase Oracle University Training and Certifications', url: 'https://www.oracle.com/in/education/training/buy/', checked: CHECKED },
        { title: 'dev.java: Getting Started with Java Certification (updated 16 May 2026)', url: 'https://dev.java/learn/validate/java-cert-overview/', checked: CHECKED },
        { title: 'Boyarsky and Selikoff: OCP Java SE 25 study guide page (secondary)', url: 'https://www.selikoff.net/ocp25/', checked: CHECKED },
        { title: 'ExamClouds: Oracle Java Certification 2026, 8 Dec 2026 (secondary)', url: 'https://www.examclouds.com/publications/ocjp-ocpjp', checked: CHECKED },
        { title: 'Trainotrack Solutions: Oracle certifications guide, 15 Dec 2026 (secondary, voucher reseller)', url: 'https://www.trainotracksolutions.com/blogs/oracle-certifications-guide', checked: CHECKED },
        { title: 'MyExamCloud: Oracle Java Certification Cost in India, Sep 2024 (secondary)', url: 'https://www.myexamcloud.com/blog/oracle-java-certification-cost-in-india.article', checked: CHECKED },
      ],
    },
    {
      code: '2V0-72.22',
      title: 'Spring Professional Develop',
      provider: 'Broadcom',
      fits: 'Modules 2, 3, 4, 6, 8, 9',
      format: `Broadcom's exam page and exam guide list these details:

| Item | Value |
|---|---|
| Questions | 60, single and multiple choice |
| Time | 130 minutes, which the guide says includes extra time for non-native English speakers |
| Passing score | 300 on a scaled score |
| Delivery | Proctored by Pearson VUE, at a test centre or online with OnVUE |
| Language | English on Broadcom's page; Pearson VUE's booking page also offers Simplified Chinese |
| Credential | Spring Certified Professional (Broadcom's pages call the current version "Spring Certified Professional 2024" and "[v2]") |

The guide describes the minimally qualified candidate as someone with 6 to 12 months of Spring experience. Training is optional: Broadcom's certification page marks the courses as recommended, and Spring Academy says there are no requirements to take the exam. (The January 2024 preparation guide still listed a required course for candidates without an earlier VMware certification; the newer pages replaced that rule.) Your profile name must match your government ID exactly, or Pearson VUE turns you away and you lose the fee. Spring Academy says the badge usually arrives within 10 business days of passing.

Broadcom publishes six sections with objectives, but **no weights**, so the table below shows none. The course column shows where this course teaches each section, for current Spring.`,
      domains: [
        { name: 'Spring Core: Java configuration, bean scopes, properties and profiles, SpEL, component scanning, the bean lifecycle, AOP · course: [Module 2](#/learn/m02)', weight: '' },
        { name: 'Data Management: `JdbcTemplate`, transactions and rollback rules, Spring Data JPA with Boot · course: [5.2](#/learn/m05/l5-2), [Module 6](#/learn/m06)', weight: '' },
        { name: 'Spring MVC: web applications with Boot, REST controllers, calling services with `RestTemplate` · course: [Module 4](#/learn/m04), [10.1](#/learn/m10/l10-1)', weight: '' },
        { name: 'Testing: JUnit 5, Spring integration tests, profiles in tests, database tests, Boot slices and MockMvc · course: [Module 9](#/learn/m09)', weight: '' },
        { name: 'Security: concepts, authentication and authorisation, method-level security · course: [Module 8](#/learn/m08)', weight: '' },
        { name: 'Spring Boot: features, dependency management, properties, auto-configuration, Actuator endpoints, custom metrics and health indicators · course: [Module 3](#/learn/m03), [12.1](#/learn/m12/l12-1)', weight: '' },
      ],
      price: `#### Price

**US$250** on Broadcom's exam and certification pages (29 December 2026). You pay by buying a *VMware Certified Exam Voucher*, listed at US$250.00 on the VMware Certification Marketplace run by Pearson; Spring Academy's FAQ says no discounts are available. You enter the voucher when you book with Pearson VUE. Broadcom publishes no rupee price: the voucher is sold in US dollars, so the amount in rupees depends on your bank's exchange rate and charges. Each voucher covers one attempt.`,
      status: `#### Status on 29 December 2026

**Bookable, but built on old Spring versions.** Broadcom's exam page is live with registration and voucher links, and Pearson VUE lists 2V0-72.22 for booking. The exam guide was last updated on 26 January 2024. Its reference list names Spring Framework 5.3, Spring Data 2021.0 and Spring Boot 2.5, and Spring Academy's FAQ says the questions use Spring Boot 2.7 and Spring Framework 5.3. Open-source support ended for Boot 2.5 on 31 May 2022, for Boot 2.7 on 30 June 2023 and for Framework 5.3 on 31 August 2024 (spring.io support data). Broadcom's certification pages list no newer Spring exam.

In June 2025 a candidate on Broadcom's community forum could not find a retake voucher for this exam; the post was later edited to say the bug had been fixed. Check that you can book a slot before you buy a voucher.`,
      sources: [
        { title: 'Broadcom: Exam 2V0-72.22, Spring Professional Develop', url: 'https://www.broadcom.com/support/education/software/certification/exams/spring-pro-develop-exam', checked: CHECKED },
        { title: 'Broadcom: Spring Certified Professional [v2]', url: 'https://www.broadcom.com/support/education/vmware/certification/spring-certified-pro', checked: CHECKED },
        { title: 'Broadcom: Spring Professional Develop exam guide (PDF, updated 26 Jan 2024)', url: 'https://docs.broadcom.com/doc/vmw-spring-professional-develop-exam-guide', checked: CHECKED },
        { title: 'Broadcom: Spring Certified Professional 2024 preparation guide (PDF, Jan 2024)', url: 'https://docs.broadcom.com/doc/vmw-spring-certified-professional', checked: CHECKED },
        { title: 'Spring Academy: FAQ (certification process and exam Spring versions)', url: 'https://spring.academy/faq', checked: CHECKED },
        { title: 'Spring Academy: Spring Certified Professional learning path', url: 'https://spring.academy/paths/spring-certified-professional-2023', checked: CHECKED },
        { title: 'VMware Certification Marketplace (Pearson): exam vouchers', url: 'https://us.vmwarecertificationmarketplace.com/exam-vouchers/c/1200070', checked: CHECKED },
        { title: 'Pearson VUE: Broadcom exam list', url: 'https://wsr.pearsonvue.com/testtaker/registration/examlist/VMWAREINC', checked: CHECKED },
        { title: 'Pearson VUE: Broadcom test-taker page', url: 'https://www.pearsonvue.com/us/en/broadcom.html', checked: CHECKED },
        { title: 'Pearson VUE: OnVUE online testing for Broadcom', url: 'https://www.pearsonvue.com/us/en/broadcom/onvue.html', checked: CHECKED },
        { title: 'spring.io support data: Spring Boot generations', url: 'https://api.spring.io/projects/spring-boot/generations', checked: CHECKED },
        { title: 'spring.io support data: Spring Framework generations', url: 'https://api.spring.io/projects/spring-framework/generations', checked: CHECKED },
        { title: 'Broadcom Community: "Can\'t schedule an exam 2V0-72.22" (15 Jun 2025)', url: 'https://community.broadcom.com/vci/question/cant-schedule-an-exam-2v0-7222', checked: CHECKED },
      ],
    },
  ],

  advice: `#### Before you book

- **Book only after two practice scores of 80% or more in a row** on that exam's test. One good score can come from luck or from remembering the questions; two in a row, a few days apart, show the knowledge holds. The Progress page tracks your last two scores for each exam.
- **Use each test as a diagnosis, not a goal.** Take it without notes, then study the rule behind every miss: each explanation states the rule and links to the lesson where the course teaches it. Use **Retry incorrect** the same day and **Take it again** a few days later (the order changes each time).
- **Twenty questions are a sample, not the exam.** 80% here is a minimum. Before booking, also go through the official objectives line by line and write a small program or test for each one. Both exams are mostly about reading code and predicting what compiles, what runs and what it prints.
- **For 1Z0-831**, run every snippet you are unsure about with \`java File.java\`; the compiler's message is usually the rule you need. Study the three areas this course does not teach (modules and \`jlink\`, \`java.io\` and serialisation, localisation) from a study guide for exam 1Z0-831.

#### What the older Spring versions in 2V0-72.22 mean for you

The questions use Spring Boot 2.7 and Framework 5.3, while this course teaches Boot 4.2.1 and Framework 7.1. Most of the container, transaction and MVC rules did not change, but in the exam you must answer as Boot 2.7 would. The practice questions here are correct for current Spring, and each explanation says where 5.3 and 2.x behaved differently. The differences you will meet most:

| Exam era (Boot 2.7, Framework 5.3) | This course (Boot 4.2, Framework 7.1) |
|---|---|
| \`RestTemplate\` (objective 3.2.2) | \`RestClient\`; \`RestTemplate\` is deprecated for removal in Framework 7.1 ([10.1](#/learn/m10/l10-1)) |
| \`@MockBean\` from Boot | \`@MockitoBean\` from Spring Framework; \`@MockBean\` was removed in Boot 4 ([9.2](#/learn/m09/l9-2)) |
| \`javax.*\` packages (\`javax.persistence\`, \`javax.servlet\`) | \`jakarta.*\` packages since Boot 3 |
| \`WebSecurityConfigurerAdapter\`, \`antMatchers\`, \`.and()\` | A \`SecurityFilterChain\` bean with the lambda DSL and \`requestMatchers\` ([8.2](#/learn/m08/l8-2)) |
| Auto-configuration listed in \`spring.factories\` | \`META-INF/spring/...AutoConfiguration.imports\` ([3.2](#/learn/m03/l3-2)) |
| \`spring-boot-starter-web\` | \`spring-boot-starter-webmvc\` and one module per technology ([3.1](#/learn/m03/l3-1)) |
| JUnit 5 | JUnit 6 (Jupiter API, same annotations) |

If you want a Spring credential mainly to learn, this course's labs and checkpoint practicals cover the same ground for the versions you will use at work.`,

  practice: [
    // ---------------------------------------------------------------- 1Z0-831
    {
      id: 'cert-1z0831-01',
      exam: '1Z0-831',
      type: 'single',
      prompt: 'A stock report uses small numeric types. What does the program print?',
      lang: 'java',
      code: `public class StockReport {
    public static void main(String[] args) {
        byte packs = 120;
        packs += 10;
        int paise = 7 / 2 * 2;
        double average = 7 / 2;
        long total = Integer.MAX_VALUE + 1;
        System.out.println(packs + " " + paise + " " + average + " " + total);
    }
}`,
      options: [
        { text: '`-126 6 3.0 -2147483648`', correct: true, why: '`packs += 10` includes an implicit cast back to `byte`, so 130 wraps to -126. `7 / 2` is integer division (3) before `* 2` and before the widening to `double`. `Integer.MAX_VALUE + 1` overflows in `int` arithmetic, and only the wrapped result is widened to `long`.' },
        { text: '`130 6 3.5 2147483648`', correct: false, why: 'This assumes each expression is computed in the type of the variable that receives it. Java evaluates the right-hand side first, here in `int` arithmetic, and converts the result afterwards.' },
        { text: '`-126 6 3.5 2147483648`', correct: false, why: '`7 / 2` has two `int` operands, so the division truncates to 3 before the value becomes `3.0`; `7 / 2.0` would give 3.5. The `long` is also wrong: the addition already overflowed as an `int`.' },
        { text: 'It does not compile: `packs += 10` needs an explicit cast', correct: false, why: 'Compound assignment operators include an implicit narrowing cast (JLS 15.26.2). The plain form `packs = packs + 10` would need the cast, because `packs + 10` is an `int`.' },
      ],
    },
    {
      id: 'cert-1z0831-02',
      exam: '1Z0-831',
      type: 'single',
      prompt: 'The shelf label for `RR-SKU-0042` is built with a text block. What does the program print?',
      lang: 'java',
      code: `public class Label {
    public static void main(String[] args) {
        String label = """
            RR-SKU-0042 \\
            Toned milk
              500 ml\\
            """;
        StringBuilder sb = new StringBuilder("milk");
        sb.insert(0, "toned ").append('!').reverse();
        String s = "milk";
        s.concat(" 500 ml");
        System.out.println(label.lines().count() + "|" + sb + "|" + s);
    }
}`,
      options: [
        { text: '`2|!klim denot|milk`', correct: true, why: 'A `\\` at the end of a text-block line joins it to the next line, so the block holds two lines, `RR-SKU-0042 Toned milk` and `  500 ml`, with no trailing newline. `StringBuilder` methods change the builder in place and return it, so `reverse()` applies to `toned milk!`. `concat` returns a new `String`, which the program discards.' },
        { text: '`3|!klim denot|milk 500 ml`', correct: false, why: 'Two mistakes: the trailing `\\` suppresses the line break, so there are two lines, and `String` is immutable, so `s.concat(...)` leaves `s` unchanged unless you assign the result.' },
        { text: '`2|toned milk!|milk`', correct: false, why: '`reverse()` is called on the builder that `insert` and `append` returned, which is the same object, and it reverses that builder in place.' },
        { text: 'It does not compile: `\\` before a line break is not a valid escape', correct: false, why: 'Since Java 15, a `\\` before the line terminator is a valid escape in text blocks: it splits a long line in the source without adding a newline. `\\s` is the other text-block escape, for one space.' },
      ],
    },
    {
      id: 'cert-1z0831-03',
      exam: '1Z0-831',
      type: 'single',
      prompt: 'The delivery-slot service also runs for a pilot store in Amsterdam, where clocks move forward at 02:00 on 28 March 2027. What does the program print?',
      lang: 'java',
      code: `import java.time.Duration;
import java.time.ZoneId;
import java.time.ZonedDateTime;

public class SlotClock {
    public static void main(String[] args) {
        ZoneId amsterdam = ZoneId.of("Europe/Amsterdam");
        ZonedDateTime start = ZonedDateTime.of(2027, 3, 27, 9, 0, 0, 0, amsterdam);
        ZonedDateTime nextDay = start.plusDays(1);
        ZonedDateTime plus24h = start.plus(Duration.ofHours(24));
        System.out.println(nextDay.toLocalTime() + " " + plus24h.toLocalTime() + " "
                + Duration.between(start, nextDay).toHours());
    }
}`,
      options: [
        { text: '`09:00 10:00 23`', correct: true, why: '`plusDays(1)` adds a calendar day to the local date-time and keeps 09:00, so only 23 hours pass. `plus(Duration.ofHours(24))` adds exact elapsed time, which lands at 10:00 local time. `Duration.between` measures the time between the two instants: 23 hours ([lesson 1.5](#/learn/m01/l1-5)).' },
        { text: '`09:00 09:00 24`', correct: false, why: 'This is the answer on a day without a clock change, which is every day in `Asia/Kolkata`. A `Duration` of 24 hours is not one calendar day when the offset changes.' },
        { text: '`10:00 10:00 24`', correct: false, why: '`plusDays` works on the local timeline: it keeps the wall-clock time and adjusts the offset from +01:00 to +02:00, instead of adding 24 hours.' },
        { text: '`09:00 10:00 24`', correct: false, why: '`Duration.between` compares instants, not wall-clock readings. From 09:00 at +01:00 to 09:00 at +02:00 is 23 hours.' },
      ],
    },
    {
      id: 'cert-1z0831-04',
      exam: '1Z0-831',
      type: 'multi',
      prompt: 'The program compiles and prints `packed, on time`. Which statements are true? Select all that apply.',
      lang: 'java',
      code: `public class OrderStates {
    sealed interface OrderState permits Placed, Packed, Delivered {}
    record Placed(String id) implements OrderState {}
    record Packed(String id, String store) implements OrderState {}
    record Delivered(String id, int minutes) implements OrderState {}

    static String describe(OrderState state) {
        return switch (state) {
            case Placed p -> "placed";
            case Packed(var id, var store) when store.startsWith("PNQ") -> "packed in Pune";
            case Packed _ -> "packed";
            case Delivered(var id, var minutes) when minutes > 20 -> "late";
            case Delivered d -> "on time";
        };
    }

    public static void main(String[] args) {
        System.out.println(describe(new Packed("RR-BLR-2027-000123", "BLR-HSR")) + ", "
                + describe(new Delivered("RR-BLR-2027-000123", 20)));
    }
}`,
      options: [
        { text: 'Moving `case Packed _` above the guarded `Packed` case makes the switch fail to compile', correct: true, why: 'The unguarded pattern matches every `Packed`, so the guarded case after it could never run; javac reports "this case label is dominated by a preceding case label". Guarded cases come first ([lesson 1.2](#/learn/m01/l1-2)).' },
        { text: 'Deleting the `case Delivered d` line makes the switch fail to compile', correct: true, why: 'The guarded `Delivered` case does not cover every `Delivered`, so the switch is no longer exhaustive: "the switch expression does not cover all possible input values".' },
        { text: 'Adding a record `Cancelled` to the `permits` clause breaks `describe` at compile time', correct: true, why: 'The interface is sealed and the switch has no `default`, so the compiler checks it against the permitted subtypes. A new subtype becomes a compile error instead of a silent fall-through, which is the reason to leave `default` out.' },
        { text: 'The switch needs a `default` branch because `OrderState` is an interface', correct: false, why: 'A switch over a sealed type is exhaustive when it covers every permitted subtype. `default` is not needed, and it would hide subtypes added later.' },
        { text: '`case Packed _` needs `--enable-preview` on Java 25', correct: false, why: 'Unnamed variables and patterns (`_`) are final since Java 22 (JEP 456).' },
        { text: '`Delivered(var id, var minutes)` obtains `minutes` by calling the record\'s `minutes()` accessor', correct: true, why: 'Record patterns read components through the accessor methods. In a run where `minutes()` was overridden to print a message, the message appeared before `late`.' },
      ],
    },
    {
      id: 'cert-1z0831-05',
      exam: '1Z0-831',
      type: 'single',
      prompt: '`Price` normalises its amount in a compact constructor. What does the program print?',
      lang: 'java',
      code: `import java.math.BigDecimal;
import java.math.RoundingMode;

public class Prices {
    record Price(String sku, BigDecimal rupees) {
        Price {
            if (rupees.signum() < 0) throw new IllegalArgumentException("negative price");
            rupees = rupees.setScale(2, RoundingMode.HALF_EVEN);
        }
        Price(String sku) { this(sku, BigDecimal.ZERO); }
    }

    public static void main(String[] args) {
        var a = new Price("RR-SKU-0042", new BigDecimal("30.125"));
        var b = new Price("RR-SKU-0042", new BigDecimal("30.12"));
        System.out.println(a.rupees() + " " + a.equals(b) + " " + new Price("RR-SKU-0107").rupees());
    }
}`,
      options: [
        { text: '`30.12 true 0.00`', correct: true, why: 'A compact constructor may reassign its parameters; the fields are assigned from them at the end. `HALF_EVEN` rounds 30.125 to 30.12 because 2 is even. Both records then hold `30.12` with scale 2, so the generated `equals` returns true. The one-argument constructor delegates with `this(...)`, so zero is normalised to `0.00` as well.' },
        { text: '`30.13 false 0.00`', correct: false, why: '30.13 would need `HALF_UP`. And `equals` compares the normalised components, which are equal.' },
        { text: '`30.125 false 0`', correct: false, why: 'This assumes the compact constructor cannot change the value. It cannot assign `this.rupees`, but reassigning the parameter `rupees` is how normalisation works ([lesson 1.2](#/learn/m01/l1-2)).' },
        { text: 'It does not compile: a record cannot declare a second constructor', correct: false, why: 'A record may declare more constructors, as long as each one delegates to another constructor with `this(...)`, as `Price(String sku)` does.' },
      ],
    },
    {
      id: 'cert-1z0831-06',
      exam: '1Z0-831',
      type: 'single',
      prompt: '`DarkStore` checks its arguments before it calls `super(...)`. What happens on Java 25?',
      lang: 'java',
      code: `public class Stores {
    static class Store {
        final String code;
        Store(String code) {
            this.code = code;
            System.out.println("Store " + code);
        }
    }

    static class DarkStore extends Store {
        final int slots;
        DarkStore(String code, int slots) {
            if (slots <= 0) throw new IllegalArgumentException("slots must be positive");
            this.slots = slots;
            String upper = code.toUpperCase();
            super(upper);
            System.out.println("DarkStore " + this.slots);
        }
    }

    public static void main(String[] args) {
        new DarkStore("pnq-baner", 40);
    }
}`,
      options: [
        { text: 'It compiles and prints `Store PNQ-BANER`, then `DarkStore 40`', correct: true, why: 'Flexible constructor bodies are final in Java 25 (JEP 513). Statements before `super(...)` may check arguments, compute values and assign fields of the class being built, but may not read those fields or call instance methods. The superclass constructor still runs completely before the statements after `super(...)`.' },
        { text: 'Compile error: the call to `super(...)` must be the first statement', correct: false, why: 'That was the rule up to Java 21. The feature was a preview in Java 22 to 24 and became final in Java 25.' },
        { text: 'Compile error: `this.slots` cannot be assigned before `super(...)`', correct: false, why: 'Assigning a field that this class declares without an initialiser is allowed before `super(...)`. Reading `this.slots` there, or calling an instance method, would be rejected.' },
        { text: 'It prints `DarkStore 40` before `Store PNQ-BANER`', correct: false, why: 'The code before `super(...)` prints nothing. `Store PNQ-BANER` comes from the superclass constructor at the `super(upper)` call, and `DarkStore 40` from the statement after it.' },
      ],
    },
    {
      id: 'cert-1z0831-07',
      exam: '1Z0-831',
      type: 'single',
      prompt: 'Which overload runs for each call? What does the program print?',
      lang: 'java',
      code: `public class Packing {
    static String pack(long qty) { return "long"; }
    static String pack(Integer qty) { return "Integer"; }
    static String pack(int... qty) { return "varargs"; }
    static String pack(Object qty) { return "Object"; }

    public static void main(String[] args) {
        short crates = 3;
        System.out.println(pack(5) + " " + pack(crates) + " " + pack(Integer.valueOf(5)) + " " + pack());
    }
}`,
      options: [
        { text: '`long long Integer varargs`', correct: true, why: 'Overload resolution runs in three phases: without boxing or varargs, then with boxing, then with varargs. `pack(5)` and `pack(crates)` can widen to `long` in the first phase, so boxing is never tried. `Integer.valueOf(5)` matches `Integer`, which is more specific than `Object`. Only the varargs method accepts no arguments.' },
        { text: '`Integer long Integer varargs`', correct: false, why: 'Boxing an `int` to `Integer` belongs to the second phase. The first phase already found `pack(long)` by widening, so the second phase never runs.' },
        { text: '`long Object Integer varargs`', correct: false, why: 'A `short` widens to `long` in the first phase, like an `int`. Boxing it to `Short` and passing it as `Object` would be the second phase.' },
        { text: 'Compile error: the call `pack()` is ambiguous', correct: false, why: 'Only `pack(int...)` is applicable to a call without arguments, so there is nothing to choose between.' },
      ],
    },
    {
      id: 'cert-1z0831-08',
      exam: '1Z0-831',
      type: 'multi',
      prompt: 'The program prints `festive+weekend 30`. Which statements are true? Select all that apply.',
      lang: 'java',
      code: `public class Offers {
    interface Festive { default String tag() { return "festive"; } }
    interface Weekend { default String tag() { return "weekend"; } }

    interface Pricing {
        int percent();
        default int capped() { return Math.min(percent(), limit()); }
        private int limit() { return 30; }
        static Pricing flat(int percent) { return () -> percent; }
    }

    static class Offer implements Festive, Weekend {
        public String tag() { return Festive.super.tag() + "+" + Weekend.super.tag(); }
    }

    public static void main(String[] args) {
        System.out.println(new Offer().tag() + " " + Pricing.flat(45).capped());
    }
}`,
      options: [
        { text: 'Without the `tag()` method in `Offer`, the class does not compile', correct: true, why: 'A class that inherits two unrelated default methods with the same signature must override it. javac reports that `Offer` "inherits unrelated defaults for tag() from types Festive and Weekend".' },
        { text: '`Festive.super.tag()` calls the default method of that named superinterface', correct: true, why: 'The `Interface.super.method()` form picks one inherited default explicitly. It works only for a direct superinterface of the class.' },
        { text: 'A class that implements `Pricing` and declares `public int limit()` returning 50 changes the result of `capped()`', correct: false, why: 'Private interface methods are not inherited and cannot be overridden, so `capped()` still calls the private `limit()`. A run with such a class printed 30.' },
        { text: 'Inside a class that implements `Pricing`, `flat(10)` can be called without the interface name', correct: false, why: 'Static interface methods are not inherited by implementing classes. The unqualified call fails with "cannot find symbol"; write `Pricing.flat(10)`.' },
        { text: '`flat` can return a lambda because `Pricing` has exactly one abstract method', correct: true, why: 'Default, private and static methods do not count, so `Pricing` is a functional interface and `() -> percent` implements `percent()`.' },
      ],
    },
    {
      id: 'cert-1z0831-09',
      exam: '1Z0-831',
      type: 'single',
      prompt: 'Delivery fees per slot are modelled with an enum (₹25, or ₹35 in the evening, waived from a subtotal of ₹199). What does the program print?',
      lang: 'java',
      code: `public class Slots {
    enum Slot {
        MORNING(25),
        EVENING(35) {
            @Override int fee(int subtotal) { return subtotal >= 199 ? 0 : 35; }
        };

        private final int base;
        Slot(int base) {
            this.base = base;
            System.out.print(name().charAt(0));
        }
        int fee(int subtotal) { return subtotal >= 199 ? 0 : base; }
    }

    public static void main(String[] args) {
        System.out.print("start ");
        System.out.println(Slot.EVENING.fee(150) + " " + Slot.valueOf("MORNING").ordinal() + " "
                + (Slot.EVENING.getClass() == Slot.class));
    }
}`,
      options: [
        { text: '`start ME35 0 false`', correct: true, why: 'The enum class is initialised at its first use, `Slot.EVENING`, after `start ` has been printed; each constant\'s constructor then prints its first letter. `EVENING` has a body, so it is an instance of an anonymous subclass and `getClass()` is not `Slot.class` (`getDeclaringClass()` is). A subtotal of 150 pays the fee of 35, and `MORNING` has ordinal 0.' },
        { text: '`MEstart 35 0 true`', correct: false, why: 'Enum constants are created when the enum class is initialised, at its first active use, not when the program starts. A constant with a body is also a subclass instance.' },
        { text: '`start ME35 1 false`', correct: false, why: 'Ordinals start at 0 in declaration order, so `MORNING` is 0.' },
        { text: '`start ME0 0 false`', correct: false, why: 'The fee is waived only from a subtotal of 199. A subtotal of 150 pays the evening fee of 35.' },
      ],
    },
    {
      id: 'cert-1z0831-10',
      exam: '1Z0-831',
      type: 'order',
      prompt: 'Put the lines that this program prints in order.',
      lang: 'java',
      code: `public class Resources {
    record Resource(String name) implements AutoCloseable {
        Resource { System.out.println("open " + name); }
        @Override public void close() { System.out.println("close " + name); }
    }

    public static void main(String[] args) {
        try (var db = new Resource("db"); var queue = new Resource("queue")) {
            System.out.println("work");
            throw new IllegalStateException("stock");
        } catch (IllegalStateException e) {
            System.out.println("catch " + e.getMessage());
        } finally {
            System.out.println("finally");
        }
    }
}`,
      items: ['`open db`', '`open queue`', '`work`', '`close queue`', '`close db`', '`catch stock`', '`finally`'],
      why: 'Resources are opened from left to right and closed in reverse order as soon as the `try` block ends, before any `catch` or `finally` block runs. If a `close()` had thrown as well, the body\'s exception would stay the primary one and the close failure would be attached to it as a suppressed exception ([lesson 1.5](#/learn/m01/l1-5)).',
    },
    {
      id: 'cert-1z0831-11',
      exam: '1Z0-831',
      type: 'single',
      prompt: 'A basket keeps SKUs in the order they were added. What does the program print?',
      lang: 'java',
      code: `import java.util.Arrays;
import java.util.LinkedHashSet;
import java.util.List;

public class Basket {
    public static void main(String[] args) {
        var basket = new LinkedHashSet<>(List.of("RR-SKU-0042", "RR-SKU-0107", "RR-SKU-0230"));
        basket.addFirst("RR-SKU-0230");
        basket.addLast("RR-SKU-0311");
        List<String> newestFirst = basket.reversed().stream().toList();
        List<String> fixed = Arrays.asList("a", "b");
        fixed.set(0, "z");
        String result;
        try {
            List.copyOf(newestFirst).add("x");
            result = "added";
        } catch (UnsupportedOperationException e) {
            result = "UOE";
        }
        System.out.println(basket.getFirst() + " " + newestFirst.getFirst() + " " + fixed + " " + result);
    }
}`,
      options: [
        { text: '`RR-SKU-0230 RR-SKU-0311 [z, b] UOE`', correct: true, why: 'On a `LinkedHashSet`, `addFirst` moves an element that is already present to the front, and `addLast` appends. `reversed()` is a reverse-ordered view, so its first element is the last one added. `Arrays.asList` is fixed-size but allows `set`, while `List.copyOf` returns an unmodifiable list whose `add` throws ([lesson 1.3](#/learn/m01/l1-3)).' },
        { text: '`RR-SKU-0042 RR-SKU-0311 [z, b] UOE`', correct: false, why: 'A plain `add` of an element that is already present changes nothing, but `addFirst` on a `LinkedHashSet` relocates it to the front (sequenced collections, JDK 21).' },
        { text: '`RR-SKU-0230 RR-SKU-0042 [z, b] UOE`', correct: false, why: '`reversed()` starts from the last element in encounter order, which is `RR-SKU-0311` after `addLast`.' },
        { text: 'It throws `UnsupportedOperationException` at `fixed.set(0, "z")`', correct: false, why: '`Arrays.asList` returns a fixed-size list backed by the array: `set` works, while `add` and `remove` throw.' },
      ],
    },
    {
      id: 'cert-1z0831-12',
      exam: '1Z0-831',
      type: 'multi',
      prompt: 'Order lines are summarised with collectors. What happens when the program runs? Select all that apply.',
      lang: 'java',
      code: `import java.util.List;
import java.util.Map;
import java.util.TreeMap;
import java.util.stream.Collectors;

public class LineSummary {
    record Line(String store, String sku, int qty) {}

    public static void main(String[] args) {
        var lines = List.of(
                new Line("PNQ-BANER", "RR-SKU-0042", 2),
                new Line("BLR-HSR", "RR-SKU-0107", 1),
                new Line("PNQ-BANER", "RR-SKU-0230", 3),
                new Line("HYD-GACHI", "RR-SKU-0042", 6));
        Map<Boolean, Long> bulk = lines.stream()
                .collect(Collectors.partitioningBy(l -> l.qty() >= 10, Collectors.counting()));
        Map<String, Integer> perStore = lines.stream()
                .collect(Collectors.groupingBy(Line::store, TreeMap::new, Collectors.summingInt(Line::qty)));
        System.out.println(bulk + " " + perStore);
        Map<String, Integer> bySku = lines.stream().collect(Collectors.toMap(Line::sku, Line::qty));
        System.out.println(bySku.size());
    }
}`,
      options: [
        { text: 'The first line printed is `{false=4, true=0} {BLR-HSR=1, HYD-GACHI=6, PNQ-BANER=5}`', correct: true, why: '`partitioningBy` always returns both keys, even when a partition is empty, and `counting()` gives 0 for it. The `TreeMap::new` supplier keeps the stores sorted by key.' },
        { text: '`bulk` prints as `{false=4}` because no line has a quantity of 10 or more', correct: false, why: 'Unlike `groupingBy`, `partitioningBy` always contains both `false` and `true`.' },
        { text: 'The `toMap` call throws `IllegalStateException` because of the duplicate key `RR-SKU-0042`', correct: true, why: 'Two lines share the SKU. Without a merge function, `toMap` fails with "Duplicate key RR-SKU-0042 (attempted merging values 2 and 6)". Pass `Integer::sum` as the third argument to add them ([lesson 1.4](#/learn/m01/l1-4)).' },
        { text: 'The `toMap` call keeps the last value for `RR-SKU-0042`, so the second line is `3`', correct: false, why: 'Keeping the last value is what `Map.put` does. `Collectors.toMap` without a merge function refuses to choose and throws.' },
        { text: 'Using `parallelStream()` for `perStore` would change the totals', correct: false, why: 'Collectors are built for parallel streams: each thread fills its own container and the containers are merged, so the totals stay the same. A run with `parallelStream()` printed the same map.' },
      ],
    },
    {
      id: 'cert-1z0831-13',
      exam: '1Z0-831',
      type: 'short',
      prompt: 'What does the program print? Type the whole line.',
      lang: 'java',
      code: `import java.util.stream.Gatherers;
import java.util.stream.Stream;

public class Windows {
    public static void main(String[] args) {
        var pairs = Stream.of(30, 95, 55, 45, 285).gather(Gatherers.windowFixed(2)).toList();
        var running = Stream.of(30, 95, 55).gather(Gatherers.scan(() -> 0, Integer::sum)).toList();
        System.out.println(pairs + " " + running);
    }
}`,
      accept: ['[[30, 95], [55, 45], [285]] [30, 125, 180]', '/^\\[\\[30,\\s*95\\],\\s*\\[55,\\s*45\\],\\s*\\[285\\]\\]\\s+\\[30,\\s*125,\\s*180\\]$/'],
      answer: '`[[30, 95], [55, 45], [285]] [30, 125, 180]`',
      why: '`Gatherers.windowFixed(2)` groups the elements into lists of two, and the last window may be shorter. `Gatherers.scan` emits every intermediate result of the running total, starting from the initial value 0. Gatherers are final since JDK 24 (JEP 485); the exam objectives call them gather operations ([lesson 1.4](#/learn/m01/l1-4)).',
    },
    {
      id: 'cert-1z0831-14',
      exam: '1Z0-831',
      type: 'match',
      prompt: 'Match each directive in the `module-info.java` of `in.rasoirush.catalogue` with its effect.',
      pairs: [
        { left: '`requires transitive in.rasoirush.money;`', right: 'Modules that require the catalogue can also use the money types without requiring that module' },
        { left: '`exports in.rasoirush.catalogue.api;`', right: 'Public types in the package can be used at compile time and run time by every module that reads this one' },
        { left: '`exports in.rasoirush.catalogue.spi to in.rasoirush.inventory;`', right: 'Only `in.rasoirush.inventory` may use the package' },
        { left: '`opens in.rasoirush.catalogue.model;`', right: 'Code may reflect on every member at run time, private ones included, but cannot compile against the package' },
        { left: '`uses in.rasoirush.pricing.PriceRule;`', right: 'This module looks up implementations with `ServiceLoader`' },
        { left: '`provides in.rasoirush.pricing.PriceRule with in.rasoirush.pricing.FestiveRule;`', right: 'This module supplies an implementation to `ServiceLoader`' },
      ],
      why: 'In a run with three modules, an `app` module that required only the catalogue used the `Money` type through `requires transitive` and read a private field of an opened class by reflection. Importing the opened package failed to compile with "package in.rasoirush.catalogue.model is not visible", because `opens` grants reflective access only. An export with `to` is a qualified export. `uses` and `provides ... with` are the two halves of a service. Frameworks such as Hibernate and Jackson need `opens` for the packages of your entities and DTOs in a modular application.',
    },
    {
      id: 'cert-1z0831-15',
      exam: '1Z0-831',
      type: 'multi',
      prompt: '`Kiosk.java` contains only these lines, and you run `java Kiosk.java` on JDK 25. Which statements are true? Select all that apply.',
      lang: 'java',
      code: `String store = "PNQ-BANER";

void main() {
    List<String> kits = List.of("RR-SKU-0725", "RR-SKU-0042");
    IO.println("Open " + store + " " + kits.size() + " " + getClass().getSimpleName());
}`,
      options: [
        { text: 'It prints `Open PNQ-BANER 2 Kiosk`', correct: true, why: 'A compact source file declares a class implicitly, named after the file. The launcher creates an instance and calls its instance `main()` method.' },
        { text: 'It needs `--enable-preview` on JDK 25', correct: false, why: 'Compact source files and instance `main` methods are final in JDK 25 (JEP 512), after previews in JDK 21 to 24.' },
        { text: '`List` needs no import, because a compact source file imports the `java.base` module automatically', correct: true, why: 'The file behaves as if it began with `import module java.base;` (module import declarations, JEP 511, also final in JDK 25), so every public type in the packages that `java.base` exports, such as `java.util.List`, is in scope.' },
        { text: '`main` can read `store` only because `main` is an instance method', correct: true, why: '`store` is an instance field of the implicit class. With `static void main()`, the compiler reports "non-static variable store cannot be referenced from a static context".' },
        { text: 'Code in the file can call a static method `greet()` as `Kiosk.greet()`', correct: false, why: 'An implicitly declared class cannot be referenced by name: `Kiosk.greet()` fails with "cannot find symbol ... variable Kiosk". Call `greet()` without a qualifier.' },
        { text: '`IO.println` needs `import java.io.IO;`', correct: false, why: 'In JDK 25 the class is `java.lang.IO`, so no class needs an import for it; a check of `IO.class.getName()` printed `java.lang.IO`.' },
      ],
    },
    {
      id: 'cert-1z0831-16',
      exam: '1Z0-831',
      type: 'multi',
      prompt: 'A thousand tasks run on virtual threads, and the program printed `1000 false true`. Which statements are true? Select all that apply.',
      lang: 'java',
      code: `import java.util.concurrent.Executors;
import java.util.concurrent.atomic.AtomicInteger;

public class StockTasks {
    static final ScopedValue<String> STORE = ScopedValue.newInstance();

    public static void main(String[] args) {
        var counter = new AtomicInteger();
        var plain = new int[1];
        try (var pool = Executors.newVirtualThreadPerTaskExecutor()) {
            for (int i = 0; i < 1_000; i++) {
                pool.submit(() -> ScopedValue.where(STORE, "PNQ-BANER").run(() -> {
                    counter.incrementAndGet();
                    plain[0]++;
                }));
            }
        }
        Thread t = Thread.ofVirtual().unstarted(() -> {});
        System.out.println(counter.get() + " " + STORE.isBound() + " " + t.isDaemon());
    }
}`,
      options: [
        { text: 'The first number is always 1000, because closing the executor waits for every submitted task', correct: true, why: '`ExecutorService` is `AutoCloseable` since Java 19, and `close()` waits until the submitted tasks have finished. `incrementAndGet` is atomic, so no update is lost.' },
        { text: '`plain[0]` can end below 1000', correct: true, why: '`plain[0]++` is a read, an add and a write without synchronisation, so concurrent tasks can overwrite each other\'s updates. In 20 runs of the same pattern with 100,000 tasks, every run lost updates ([lesson 1.6](#/learn/m01/l1-6)).' },
        { text: '`STORE.isBound()` is false in `main`, because the value is bound only while `run(...)` executes, on that thread', correct: true, why: '`ScopedValue.where(...).run(...)` binds the value for the duration of the call and unbinds it afterwards, so there is nothing to clean up or leak ([lesson 1.7](#/learn/m01/l1-7)).' },
        { text: 'Virtual threads are always daemon threads', correct: true, why: '`isDaemon()` is true for every virtual thread, and `setDaemon(false)` throws `IllegalArgumentException` ("\'false\' not legal for virtual threads"). The JVM does not wait for daemon threads at exit, which is one more reason to close the executor.' },
        { text: '`ScopedValue` needs `--enable-preview` on JDK 25', correct: false, why: 'Scoped values are final in JDK 25 (JEP 506); the program ran without the flag.' },
        { text: 'Each task gets its own platform thread, so 1,000 platform threads are created', correct: false, why: 'Virtual threads run on a small pool of carrier threads, by default one per available processor. A virtual thread that blocks is unmounted so that its carrier can run another one.' },
      ],
    },
    {
      id: 'cert-1z0831-17',
      exam: '1Z0-831',
      type: 'match',
      prompt: 'Match each concurrency need in `inventory-service` with the JDK tool that fits it best.',
      pairs: [
        { left: 'A `stopped` flag that one thread sets and another thread polls', right: '`volatile boolean`' },
        { left: 'Units sold per SKU, updated from many threads', right: '`ConcurrentHashMap.merge(sku, qty, Integer::sum)`' },
        { left: 'Start packing only after three stock checks have finished', right: '`CountDownLatch` with a count of 3' },
        { left: 'At most 10 calls to PaySetu in flight at once', right: '`Semaphore` with 10 permits' },
        { left: 'Give up if a lock is not free within 50 ms', right: '`ReentrantLock.tryLock(50, TimeUnit.MILLISECONDS)`' },
        { left: 'A counter that many threads increment and that is read rarely', right: '`LongAdder`' },
      ],
      why: '`volatile` gives visibility but not atomicity, so it suits a flag and nothing more. `merge` is one atomic read-modify-write per key. A latch counts down once and cannot be reset, while a semaphore hands out permits that you return with `release()` in a `finally` block. `tryLock` with a timeout gives up instead of waiting for ever, which `synchronized` cannot do. `LongAdder` spreads contended increments over several cells and adds them up in `sum()` ([lesson 1.6](#/learn/m01/l1-6)).',
    },
    {
      id: 'cert-1z0831-18',
      exam: '1Z0-831',
      type: 'short',
      prompt: 'What does the program print on Linux or macOS?',
      lang: 'java',
      code: `import java.nio.file.Path;

public class KitPaths {
    public static void main(String[] args) {
        Path kits = Path.of("/srv/rasoi/./menu/../kits");
        Path item = Path.of("/srv/rasoi/catalogue/RR-SKU-0725.json");
        System.out.println(kits.normalize().relativize(item));
    }
}`,
      accept: ['../catalogue/RR-SKU-0725.json', '/^\\.\\.[\\\\/]catalogue[\\\\/]RR-SKU-0725\\.json$/i'],
      answer: '`../catalogue/RR-SKU-0725.json`',
      why: '`normalize()` removes `.` and the `menu/..` pair, which leaves `/srv/rasoi/kits`. `relativize` builds the path from `kits` to the file: up one level, then into `catalogue`. Both methods only work on the names and never touch the file system, so the directories need not exist. On Windows the separator would be a backslash.',
    },
    {
      id: 'cert-1z0831-19',
      exam: '1Z0-831',
      type: 'single',
      prompt: 'A `Cart` is serialised and read back. What does the program print?',
      lang: 'java',
      code: `import java.io.ByteArrayInputStream;
import java.io.ByteArrayOutputStream;
import java.io.ObjectInputStream;
import java.io.ObjectOutputStream;
import java.io.Serializable;

public class CartStore {
    static class Audit {
        String note = "audit";
        Audit() { System.out.print("A"); }
    }

    static class Cart extends Audit implements Serializable {
        String owner = "Ananya";
        transient int items = 3;
        static String store = "PNQ-BANER";
        Cart() { System.out.print("C"); }
    }

    public static void main(String[] args) throws Exception {
        var bytes = new ByteArrayOutputStream();
        try (var out = new ObjectOutputStream(bytes)) {
            out.writeObject(new Cart());
        }
        Cart.store = "BLR-HSR";
        System.out.print(" | ");
        try (var in = new ObjectInputStream(new ByteArrayInputStream(bytes.toByteArray()))) {
            Cart cart = (Cart) in.readObject();
            System.out.println(cart.owner + " " + cart.items + " " + Cart.store + " " + cart.note);
        }
    }
}`,
      options: [
        { text: '`AC | AAnanya 0 BLR-HSR audit`', correct: true, why: 'Deserialisation does not run `Cart`\'s constructor or field initialisers. It calls the no-argument constructor of the first non-serialisable superclass, `Audit`, which prints `A` again and sets `note`. `owner` comes from the stream, the transient `items` gets the default 0, and the static `store` is not part of the object, so it shows the current value.' },
        { text: '`AC | ACAnanya 3 PNQ-BANER audit`', correct: false, why: 'This assumes deserialisation calls the `Cart` constructor and restores static fields. It does neither.' },
        { text: '`AC | AAnanya 3 BLR-HSR audit`', correct: false, why: 'A `transient` field is skipped when writing, and its initialiser does not run when reading, so it is 0.' },
        { text: '`AC | Ananya 0 BLR-HSR null`', correct: false, why: '`Audit` is not serialisable, so its fields are not in the stream. Its constructor runs during deserialisation instead, which prints `A` and initialises `note` to `audit`.' },
        { text: 'It throws `InvalidClassException` because `Audit` is not serialisable', correct: false, why: 'A non-serialisable superclass is allowed if it has a no-argument constructor that the subclass can access, which `Audit` has. Without one, reading would fail with `InvalidClassException: ... no valid constructor`.' },
      ],
    },
    {
      id: 'cert-1z0831-20',
      exam: '1Z0-831',
      type: 'multi',
      prompt: 'The folder `bundles` holds the three properties files described in the comment, and the program runs with `java -cp bundles Locales.java`. Which statements are true? Select all that apply.',
      lang: 'java',
      code: `import java.math.BigDecimal;
import java.text.NumberFormat;
import java.util.Locale;
import java.util.ResourceBundle;

// bundles/Messages.properties     greeting=Namaste
//                                 support=help@rasoirush.example
// bundles/Messages_en.properties  greeting=Hello
// bundles/Messages_hi.properties  greeting=Namaskar
public class Locales {
    public static void main(String[] args) {
        Locale.setDefault(Locale.US);
        Locale india = Locale.of("en", "IN");
        ResourceBundle hi = ResourceBundle.getBundle("Messages", Locale.of("hi", "IN"));
        ResourceBundle fr = ResourceBundle.getBundle("Messages", Locale.FRANCE);
        System.out.println(hi.getString("greeting") + " " + hi.getString("support") + " "
                + fr.getString("greeting") + " " + fr.getLocale());
        System.out.println(NumberFormat.getCurrencyInstance(india).format(new BigDecimal("1234567.5")) + " "
                + NumberFormat.getPercentInstance(india).format(0.125));
    }
}`,
      options: [
        { text: '`hi.getString("support")` returns `help@rasoirush.example` from the base bundle', correct: true, why: 'There is no `Messages_hi_IN`, so the lookup settles on `Messages_hi`, whose parent is the base bundle `Messages`. A key missing from a bundle is looked up in its parents.' },
        { text: 'For `Locale.FRANCE` the lookup ends at `Messages_en`, so `fr.getLocale()` prints `en`', correct: true, why: 'No French bundle exists, so `getBundle` repeats the search with the default locale (`en_US`, set at the start of `main`) before it settles for the base bundle. The result therefore depends on the JVM\'s default locale.' },
        { text: '`fr.getString("greeting")` returns `Namaste` from the base bundle', correct: false, why: 'The default-locale step finds `Messages_en` first, so the value is `Hello`.' },
        { text: 'The amount prints as `₹12,34,567.50`', correct: false, why: 'The JDK\'s `en-IN` currency format groups digits in threes and prints `₹1,234,567.50`. `java.text.DecimalFormat` supports only one grouping size, so even the pattern `#,##,##0.00` prints `1,234,567.50`.' },
        { text: 'The percentage prints as `12%`', correct: true, why: '`NumberFormat` multiplies by 100 and rounds with `RoundingMode.HALF_EVEN` by default, so 12.5 becomes 12.' },
        { text: '`hi.getString("support")` throws `MissingResourceException`', correct: false, why: 'That happens only when no bundle in the parent chain has the key, and the base bundle has it.' },
      ],
    },

    // -------------------------------------------------------------- 2V0-72.22
    {
      id: 'cert-2v07222-01',
      exam: '2V0-72.22',
      type: 'single',
      prompt: 'Dark-store packing uses a prototype `PickList`. What does the program print?',
      lang: 'java',
      code: `@Configuration
public class DispatchConfig {
    record PickList(Clock clock) {}
    record PackingStation(PickList shared, ObjectProvider<PickList> pickLists) {
        PickList fresh() { return pickLists.getObject(); }
    }

    @Bean
    public Clock storeClock() {
        return Clock.system(ZoneId.of("Asia/Kolkata"));
    }

    @Bean
    @Scope("prototype")
    public PickList pickList() {
        return new PickList(storeClock());
    }

    @Bean
    public PackingStation packingStation(PickList pickList, ObjectProvider<PickList> pickLists) {
        return new PackingStation(pickList, pickLists);
    }

    public static void main(String[] args) {
        try (var ctx = new AnnotationConfigApplicationContext(DispatchConfig.class)) {
            var station = ctx.getBean(PackingStation.class);
            System.out.println((station.shared().clock() == ctx.getBean(Clock.class)) + " "
                    + (station.shared() == ctx.getBean(PackingStation.class).shared()) + " "
                    + (station.fresh() == station.fresh()));
        }
    }
}`,
      options: [
        { text: '`true true false`', correct: true, why: 'Spring replaces the `@Configuration` class with a CGLIB subclass (`DispatchConfig$$SpringCGLIB$$0` in the run) that intercepts the call to `storeClock()` and returns the singleton, so every `PickList` holds the `Clock` bean. The singleton station was built once, with one `PickList`. Each `getObject()` is a new lookup, and every lookup of a prototype creates a new object ([lesson 2.1](#/learn/m02/l2-1), [lesson 2.2](#/learn/m02/l2-2)). Framework 5.3 behaves the same.' },
        { text: '`false true false`', correct: false, why: 'This is what the program prints with `@Configuration(proxyBeanMethods = false)`. Without the subclass, `storeClock()` is a plain Java call that builds a second `Clock`. In this lite mode, which Boot\'s auto-configurations use, ask for collaborators as `@Bean` method parameters instead.' },
        { text: '`true false false`', correct: false, why: '`packingStation` is a singleton, so both `getBean` calls return the same instance with the same `PickList`. A prototype injected into a singleton is created once and kept for the singleton\'s whole life.' },
        { text: '`true true true`', correct: false, why: '`ObjectProvider.getObject()` asks the container on every call, and each request for a prototype bean creates a new object. Only the injected `shared` list stays the same.' },
      ],
    },
    {
      id: 'cert-2v07222-02',
      exam: '2V0-72.22',
      type: 'multi',
      prompt: 'A Boot 4.2 service built with `spring-boot-starter-parent` fails at start-up with `NoUniqueBeanDefinitionException` ("expected single matching bean but found 2"). Which single changes make it start with `PaySetuGateway` injected into `CheckoutService`? Select all that apply.',
      lang: 'java',
      code: `public interface PaymentGateway {
    String charge(String orderNumber, BigDecimal amount);
}

@Component
public class PaySetuGateway implements PaymentGateway {
    public String charge(String orderNumber, BigDecimal amount) { return "UPI"; }
}

@Component
public class CashOnDeliveryGateway implements PaymentGateway {
    public String charge(String orderNumber, BigDecimal amount) { return "COD"; }
}

@Service
public class CheckoutService {
    private final PaymentGateway gateway;

    public CheckoutService(PaymentGateway gateway) {
        this.gateway = gateway;
    }
}`,
      options: [
        { text: 'Annotate `PaySetuGateway` with `@Primary`', correct: true, why: 'When several candidates match one injection point, the primary bean wins. In the run the context started and `charge` reached `PaySetuGateway`. It is the usual way to mark a default implementation, in Framework 5.3 as well.' },
        { text: 'Annotate the constructor parameter with `@Qualifier("paySetuGateway")`', correct: true, why: 'The default name of a scanned component is its simple class name with a lower-case first letter, and the qualifier narrows the candidates to that one bean.' },
        { text: 'Rename the constructor parameter to `paySetuGateway`', correct: true, why: 'Without a primary bean, Spring 7.1 compares the parameter name with the bean names, and Boot\'s parent POM compiles with `-parameters`, so the name is known at run time. Framework 5.3 differs in two ways: it checked `@Priority` before the name (the order changed in 6.2), and it could also read names from debug information, a fallback that 6.1 removed. Prefer an explicit qualifier, because a refactor can rename a parameter ([lesson 2.1](#/learn/m02/l2-1)).' },
        { text: 'Annotate `PaySetuGateway` with `@Order(1)`', correct: false, why: '`@Order` sorts the beans injected into a `List<PaymentGateway>`; it never chooses one bean for a single injection point. The run failed with the same `NoUniqueBeanDefinitionException`.' },
        { text: 'Annotate `CashOnDeliveryGateway` with `@Fallback`', correct: true, why: 'Since Framework 6.2, a fallback bean is injected only when no other candidate is left, so `PaySetuGateway` is the one remaining candidate. The annotation does not exist in 5.3, so the exam cannot ask about it.' },
        { text: 'Annotate the constructor parameter with `@Lazy`', correct: false, why: '`@Lazy` injects a proxy that looks the bean up on first use. The context started, but the first `charge` call failed with `NoUniqueBeanDefinitionException`: the error moved from the deployment to a customer\'s checkout.' },
        { text: 'Set `spring.main.allow-bean-definition-overriding=true`', correct: false, why: 'Overriding concerns two definitions with the same bean name. These beans have different names, and the run with the property set failed with the same exception.' },
      ],
    },
    {
      id: 'cert-2v07222-03',
      exam: '2V0-72.22',
      type: 'match',
      prompt: 'A Boot 4.2 service reads this `application.properties`, and no other source sets these keys. Match each annotation with its effect.',
      lang: 'properties',
      code: `rasoi.delivery.fee=25.00
rasoi.stores=PNQ-BANER,PNQ-KOTHRUD,BLR-HSR,HYD-GACHI
spring.profiles.active=dev`,
      pairs: [
        { left: '`@Value("${rasoi.delivery.fee}") BigDecimal fee`', right: 'Injects `25.00` from the file' },
        { left: '`@Value("${rasoi.delivery.free-above:199.00}") BigDecimal freeAbove`', right: 'Injects the default, `199.00`' },
        { left: `\`@Value("#{'\${rasoi.stores}'.split(',').length}") int stores\``, right: 'Injects `4`' },
        { left: '`@Value("${rasoi.delivery.promise-minutes}") int minutes`', right: 'Start-up fails with "Could not resolve placeholder"' },
        { left: '`@Profile({"staging", "dev"})` on a `@Component`', right: 'The bean is registered' },
        { left: '`@Profile("prod & !perf")` on a `@Component`', right: 'The bean is not registered' },
      ],
      why: 'Spring resolves `${...}` placeholders from the `Environment` first, and the default after the colon applies only when no source has the key. It then evaluates `#{...}` as SpEL, so the expression splits the already resolved list. Boot registers a strict placeholder configurer, so a missing key without a default stops start-up; without one, the run injected the literal text `${rasoi.delivery.promise-minutes}` and failed only when converting it to `int`. A list in `@Profile` matches when any of its profiles is active, and expressions combine names with `!`, `&` and `|`. Framework 5.3 and Boot 2.x behave the same ([lesson 2.3](#/learn/m02/l2-3)).',
    },
    {
      id: 'cert-2v07222-04',
      exam: '2V0-72.22',
      type: 'order',
      prompt: '`StockCache` has an `@Autowired` setter, a `@PostConstruct` method and `afterPropertiesSet()`, and is declared with `@Bean(initMethod = "connect")`. The context also holds a `BeanFactoryPostProcessor`, a custom `BeanPostProcessor` and an aspect that advises `StockCache`. Put the steps in the order Spring runs them for this bean.',
      items: [
        'A `BeanFactoryPostProcessor` can edit the `stockCache` bean definition',
        'The `StockCache` constructor runs',
        'The `@Autowired` setter `setStoreCode(...)` runs',
        'The custom `BeanPostProcessor` receives the bean in `postProcessBeforeInitialization`',
        'The `@PostConstruct` method runs',
        '`afterPropertiesSet()` runs',
        '`connect()`, the `initMethod`, runs',
        '`postProcessAfterInitialization` returns the proxy that other beans receive',
      ],
      why: 'Definitions are edited before any bean exists. Each bean is then constructed, injected, given its name through `Aware` callbacks such as `setBeanName`, and passed through every `postProcessBeforeInitialization`. Spring registers its own annotation post-processors last, so in the run the custom post-processor saw the bean just before `@PostConstruct` ran. Then come `afterPropertiesSet()`, the `initMethod`, and the auto-proxy creator in `postProcessAfterInitialization`. So `@PostConstruct` runs on the raw object, and a `@Transactional` method called from it gets no transaction. Framework 5.3 runs the same order, with the annotations in `javax.annotation` instead of `jakarta.annotation` ([lesson 2.2](#/learn/m02/l2-2)).',
    },
    {
      id: 'cert-2v07222-05',
      exam: '2V0-72.22',
      type: 'match',
      prompt: 'Four methods are each called once through their beans\' proxies: `place(PlaceOrder)`, annotated `@Audited`, and `find(String)` of `OrderService` in `in.rasoirush.order`; `get(String)` of `OrderController` in `in.rasoirush.order.web`; and `charge(String, BigDecimal)` of `PaySetuGateway` in `in.rasoirush.payment`. Match each pointcut expression with the methods it selects.',
      pairs: [
        { left: '`execution(* in.rasoirush..*Service.*(..))`', right: '`place` and `find`' },
        { left: '`within(in.rasoirush.order..*)`', right: '`place`, `find` and `get`' },
        { left: '`@annotation(in.rasoirush.order.Audited)`', right: '`place` only' },
        { left: '`bean(*Controller)`', right: '`get` only' },
        { left: '`execution(* *(String, ..)) && within(in.rasoirush.payment..*)`', right: '`charge` only' },
        { left: '`execution(public * in.rasoirush..*.*(String))`', right: '`find` and `get`' },
      ],
      why: '`execution` matches method signatures: `..` in a package pattern means any sub-package, `(..)` any arguments, and `(String, ..)` a first parameter of type `String` followed by anything. `within` selects every method of the types in a package, `@annotation` the methods that carry an annotation, and `bean` matches Spring bean names, a Spring AOP addition that AspectJ itself does not have. In a Boot web application, `bean(*Controller)` also matches Boot\'s own `basicErrorController`, so keep patterns narrow. The run recorded exactly these sets. The pointcut language is AspectJ\'s and is unchanged since Framework 5.3 ([lesson 2.4](#/learn/m02/l2-4)).',
    },
    {
      id: 'cert-2v07222-06',
      exam: '2V0-72.22',
      type: 'single',
      prompt: 'A Boot 4.2 service with `spring-boot-starter-aspectj` contains the two classes below. Another bean calls `feeCalculator.fee(new BigDecimal("150.00"), true)`. What does the call print?',
      lang: 'java',
      code: `package in.rasoirush.pricing;

@Service
public class FeeCalculator {
    private static final BigDecimal FREE_ABOVE = new BigDecimal("199.00");

    public BigDecimal fee(BigDecimal subtotal, boolean evening) {
        if (isWaived(subtotal)) return BigDecimal.ZERO;
        return evening ? new BigDecimal("35.00") : new BigDecimal("25.00");
    }

    public boolean isWaived(BigDecimal subtotal) {
        return subtotal.compareTo(FREE_ABOVE) >= 0;
    }
}

@Aspect
@Component
public class FeeAudit {
    @Pointcut("execution(* in.rasoirush.pricing.FeeCalculator.*(..))")
    void fees() {}

    @Around("fees()")
    public Object around(ProceedingJoinPoint call) throws Throwable {
        System.out.print("around> ");
        Object result = call.proceed();
        System.out.print("<around ");
        return result;
    }

    @Before("fees()")
    public void before(JoinPoint call) { System.out.print("before:" + call.getSignature().getName() + " "); }

    @AfterReturning(pointcut = "fees()", returning = "result")
    public void returned(Object result) { System.out.print("returned:" + result + " "); }

    @After("fees()")
    public void after() { System.out.print("after "); }
}`,
      options: [
        { text: '`around> before:fee returned:35.00 after <around`', correct: true, why: 'Within one aspect, Spring orders advice by type: `@Around` is outermost, then `@Before`; on the way out `@AfterReturning` runs before `@After`, which behaves like a `finally` block. `fee` calls `isWaived` on `this`, the target object, so that call never passes through the proxy and is not advised. The ordering rule dates from Framework 5.2.7, so the exam\'s 5.3 gives the same answer ([lesson 2.4](#/learn/m02/l2-4)).' },
        { text: '`around> before:fee around> before:isWaived returned:false after <around returned:35.00 after <around`', correct: false, why: 'This needs AspectJ weaving, which changes the class itself. A Spring AOP proxy sees only the calls that arrive through it, and the call to `isWaived` stays inside the target.' },
        { text: '`around> before:fee after returned:35.00 <around`', correct: false, why: '`@After` has the semantics of a `finally` block, so within one aspect it runs after `@AfterReturning` and `@AfterThrowing`.' },
        { text: '`before:fee around> returned:35.00 <around after`', correct: false, why: '`@Around` has the highest precedence within an aspect, so it wraps the other advice: it starts first and finishes last.' },
        { text: 'Nothing: the aspect also needs `@EnableAspectJAutoProxy` on a configuration class', correct: false, why: 'Boot\'s `AopAutoConfiguration` switches auto-proxying on when the starter is present: the run created a `FeeCalculator$$SpringCGLIB$$0` proxy, and nothing was printed only after setting `spring.aop.auto=false`. Plain Spring needs `@EnableAspectJAutoProxy`. In Boot 2.x the starter was called `spring-boot-starter-aop`.' },
      ],
    },
    {
      id: 'cert-2v07222-07',
      exam: '2V0-72.22',
      type: 'single',
      prompt: 'The `stock` table has the primary key `(store_code, sku)` and holds two rows for `PNQ-BANER`: `RR-SKU-0042` with 40 units and `RR-SKU-0107` with 3. There is no row for `RR-SKU-0866`. What does `report("PNQ-BANER")` return on PostgreSQL?',
      lang: 'java',
      code: `@Repository
public class StockDao {
    private final JdbcTemplate jdbc;

    public StockDao(JdbcTemplate jdbc) { this.jdbc = jdbc; }

    public String report(String store) {
        List<String> low = jdbc.query(
                "select sku from stock where store_code = ? and on_hand < 5 order by sku",
                (rs, rowNum) -> rs.getString("sku"), store);
        int rows = jdbc.update("update stock set on_hand = on_hand + 10 where store_code = ?", store);
        String missing;
        try {
            jdbc.queryForObject("select on_hand from stock where store_code = ? and sku = ?",
                    Integer.class, store, "RR-SKU-0866");
            missing = "found";
        } catch (DataAccessException e) {
            missing = e.getClass().getSimpleName();
        }
        String duplicate;
        try {
            jdbc.update("insert into stock values (?, ?, ?)", store, "RR-SKU-0042", 5);
            duplicate = "inserted";
        } catch (DataAccessException e) {
            duplicate = e.getClass().getSimpleName();
        }
        return low + " " + rows + " " + missing + " " + duplicate;
    }
}`,
      options: [
        { text: '`[RR-SKU-0107] 2 EmptyResultDataAccessException DuplicateKeyException`', correct: true, why: '`query` with a `RowMapper` maps every row and returns an empty list when nothing matches. `update` returns the number of rows changed, here both Baner rows. `queryForObject` needs exactly one row: none gives `EmptyResultDataAccessException`, and two gave `IncorrectResultSizeDataAccessException` ("expected 1, actual 2"). `JdbcTemplate` translates every `SQLException` into Spring\'s unchecked `DataAccessException` hierarchy, and PostgreSQL\'s SQLSTATE 23505 becomes `DuplicateKeyException`, as in Framework 5.3. `JdbcClient` from [lesson 5.2](#/learn/m05/l5-2) behaves the same: `.single()` threw `EmptyResultDataAccessException` and `.optional()` returned an empty `Optional`.' },
        { text: '`[RR-SKU-0107] 2 found DuplicateKeyException`', correct: false, why: '`queryForObject` returns `null` only when its single row holds SQL `NULL`; a missing row is an error. When absence is normal, use `query` and take the first element, or `JdbcClient`\'s `.optional()`.' },
        { text: '`[RR-SKU-0107] 1 EmptyResultDataAccessException DuplicateKeyException`', correct: false, why: '`update` returns the total number of rows the statement changed, and the `where` clause matches both Baner rows.' },
        { text: '`[RR-SKU-0107] 2 EmptyResultDataAccessException DataIntegrityViolationException`', correct: false, why: 'Spring picks the most specific exception it can. `DuplicateKeyException` extends `DataIntegrityViolationException`, so a `catch` of the parent type would also catch it, but `getClass()` reports the subclass.' },
        { text: 'It does not compile: the `JdbcTemplate` calls throw `SQLException`, which must be caught', correct: false, why: '`JdbcTemplate` methods declare no checked exceptions, and `DataAccessException` extends `RuntimeException`. Callers handle only the failures they can do something about, and the original `SQLException` stays available through `getCause()`.' },
      ],
    },
    {
      id: 'cert-2v07222-08',
      exam: '2V0-72.22',
      type: 'single',
      prompt: '`PaySetuClient.refund` can throw `RefundRejectedException`, a checked exception, `PaySetuTimeoutException`, which extends `RuntimeException`, or `IllegalStateException`. After which of them is the `REQUESTED` row still in the table?',
      lang: 'java',
      code: `@Service
public class RefundService {
    private final JdbcTemplate jdbc;
    private final PaySetuClient paySetu;

    public RefundService(JdbcTemplate jdbc, PaySetuClient paySetu) {
        this.jdbc = jdbc;
        this.paySetu = paySetu;
    }

    @Transactional(noRollbackFor = PaySetuTimeoutException.class)
    public void refund(String orderNumber) throws RefundRejectedException {
        jdbc.update("insert into refund (order_number, status) values (?, 'REQUESTED')", orderNumber);
        paySetu.refund(orderNumber);
    }
}`,
      options: [
        { text: '`RefundRejectedException` and `PaySetuTimeoutException`', correct: true, why: 'By default Spring rolls back for unchecked exceptions (`RuntimeException` and `Error`) and commits for checked ones, a rule inherited from EJB. `noRollbackFor` adds a rule that commits for the timeout although it is unchecked, so in the run only `IllegalStateException` rolled back. Since Framework 6.2, `@EnableTransactionManagement(rollbackOn = RollbackOn.ALL_EXCEPTIONS)` makes checked exceptions roll back as well; the run then kept only the timeout row. The exam\'s 5.3 has the default rule only ([lesson 6.5](#/learn/m06/l6-5)).' },
        { text: 'Only `RefundRejectedException`', correct: false, why: '`noRollbackFor` overrides the default for `PaySetuTimeoutException` and its subclasses, so that row was committed too.' },
        { text: 'Only `PaySetuTimeoutException`', correct: false, why: 'That is the result with `rollbackOn = RollbackOn.ALL_EXCEPTIONS`, or with `rollbackFor = RefundRejectedException.class` on the method. With the defaults, a checked exception commits.' },
        { text: 'None of them: every exception rolls back', correct: false, why: 'Only unchecked exceptions roll back by default. A checked exception commits the work done so far, which surprises many teams; add `rollbackFor` where that is wrong.' },
        { text: 'All three', correct: false, why: '`IllegalStateException` is a `RuntimeException`, so the default rule rolls it back; `noRollbackFor` names only the timeout.' },
      ],
    },
    {
      id: 'cert-2v07222-09',
      exam: '2V0-72.22',
      type: 'single',
      prompt: '`AuditService.record` is annotated `@Transactional(propagation = Propagation.REQUIRES_NEW)` and inserts an audit row. `LoyaltyService.award` is `@Transactional` with default settings and throws `IllegalStateException`. What does the caller of `place` get, and which rows exist afterwards?',
      lang: 'java',
      code: `@Service
public class CheckoutService {
    private static final Logger log = LoggerFactory.getLogger(CheckoutService.class);
    private final OrderRepository orders;
    private final AuditService audit;
    private final LoyaltyService loyalty;

    // constructor omitted

    @Transactional
    public void place(Order order) {
        orders.save(order);
        audit.record(order.getOrderNumber(), "PLACED");
        try {
            loyalty.award(order);
        } catch (IllegalStateException e) {
            log.warn("No points for {}", order.getOrderNumber());
        }
    }
}`,
      options: [
        { text: '`UnexpectedRollbackException`; the audit row exists and the order row does not', correct: true, why: '`REQUIRES_NEW` suspended the outer transaction and committed the audit row in a transaction of its own, on its own connection. `award` joined the outer transaction, and its interceptor marked that transaction rollback-only before the `catch` block ran. When `place` returned, the commit found the mark, rolled back and threw "Transaction silently rolled back because it has been marked as rollback-only". The run left no order row and one audit row; Framework 5.3 behaves the same ([lesson 6.5](#/learn/m06/l6-5)).' },
        { text: 'A normal return; both rows exist', correct: false, why: 'Catching the exception does not clear the rollback-only mark. If loyalty points are optional, run `award` in its own `REQUIRES_NEW` transaction, or after the order transaction.' },
        { text: '`UnexpectedRollbackException`; neither row exists', correct: false, why: 'The audit transaction was independent and had already committed when the outer transaction rolled back.' },
        { text: '`IllegalStateException`; neither row exists', correct: false, why: 'The exception was caught inside `place`. The caller gets a different exception, thrown by the commit attempt, and the audit row survives.' },
      ],
    },
    {
      id: 'cert-2v07222-10',
      exam: '2V0-72.22',
      type: 'short',
      prompt: '`Order` is a JPA entity with the attributes `storeCode` (`String`) and `placedAt` (`Instant`). In `OrderRepository extends JpaRepository<Order, Long>`, which method name in `List<Order> ___(String storeCode)` makes Spring Data JPA derive a query for the three most recently placed orders of one store? Type the method name.',
      accept: ['findTop3ByStoreCodeOrderByPlacedAtDesc', 'findFirst3ByStoreCodeOrderByPlacedAtDesc', '/^(find|read|get|query|search|stream)(top|first)3bystorecodeorderbyplacedatdesc$/i'],
      answer: '`findTop3ByStoreCodeOrderByPlacedAtDesc` (`findFirst3ByStoreCodeOrderByPlacedAtDesc` is the same)',
      why: 'A derived query name has a subject (`find...By`, where `Top3` or `First3` limits the rows), a predicate on an attribute (`StoreCode`, compared with equality) and an `OrderBy` clause with a direction. At start-up Spring Data turned it into `where so1_0.store_code=? order by so1_0.placed_at desc fetch first ? rows only`, and the prefixes `read`, `get`, `query`, `search` and `stream` gave the same query. A misspelt attribute stops start-up: `findTop3ByStoreCod...` failed with `PropertyReferenceException` ("No property \'storeCod\' found ... Did you mean \'storeCode\'"). The naming rules are the same in Spring Data 2021.0, the version the exam guide lists ([lesson 6.4](#/learn/m06/l6-4)).',
    },
    {
      id: 'cert-2v07222-11',
      exam: '2V0-72.22',
      type: 'multi',
      prompt: '`inventory-service` is built on `spring-boot-starter-parent` 4.2.1 with `spring-boot-starter-jdbc` and the PostgreSQL driver. Its `application.properties` sets `spring.datasource.url` and `spring.datasource.hikari.maximum-pool-size=20`. A developer adds the class below for reports. Which statements are true? Select all that apply.',
      lang: 'java',
      code: `@Configuration(proxyBeanMethods = false)
public class ReplicaConfig {
    @Bean
    public DataSource reportingDataSource() {
        var ds = new HikariDataSource();
        ds.setJdbcUrl("jdbc:postgresql://replica.internal:5432/inventory");
        ds.setUsername("reporting");
        ds.setPassword(System.getenv("REPORTING_DB_PASSWORD"));
        return ds;
    }
}`,
      options: [
        { text: 'Boot no longer builds a pool from `spring.datasource.url`, so every query of the service now goes to the replica', correct: true, why: 'Boot creates its pool only under `@ConditionalOnMissingBean` for `DataSource` and `XADataSource`. Your configuration is registered before any auto-configuration, so the condition sees your bean and Boot backs off. The context in the run held a single `DataSource`, `reportingDataSource`, so writes would go to the replica as well. For two databases, declare both pools yourself, mark the main one `@Primary` and bind each from its own properties ([lesson 3.2](#/learn/m03/l3-2)).' },
        { text: 'The replica pool allows 20 connections, because `spring.datasource.hikari.*` applies to every Hikari pool in the context', correct: false, why: 'Boot binds those properties only into the pool it creates itself. The run printed a maximum pool size of 10, Hikari\'s default, for `reportingDataSource`. With `@ConfigurationProperties("spring.datasource.hikari")` on the `@Bean` method and `HikariDataSource` as its return type, the run printed 20.' },
        { text: 'Boot still auto-configures a `JdbcTemplate`, and it uses `reportingDataSource`', correct: true, why: '`JdbcTemplateAutoConfiguration` needs exactly one `DataSource` candidate (`@ConditionalOnSingleCandidate`), whatever its name; the report said it "found a single bean \'reportingDataSource\'". With two `DataSource` beans and neither marked `@Primary`, it backs off as well.' },
        { text: 'Starting the service with `--debug` prints a report that names `reportingDataSource` as the reason Boot skipped its own pool', correct: true, why: 'Under "Negative matches", the report in the run listed `DataSourceAutoConfiguration.PooledDataSourceConfiguration` with "@ConditionalOnMissingBean (types: javax.sql.DataSource,javax.sql.XADataSource; SearchStrategy: all) found beans of type \'javax.sql.DataSource\' reportingDataSource". Boot 2.x prints the same report; its auto-configuration classes sat in the single `spring-boot-autoconfigure` jar and were listed in `spring.factories`.' },
        { text: 'Boot backs off only when the bean is named `dataSource`', correct: false, why: 'The condition matches by type, not by name. The bean in the run was called `reportingDataSource`, and Boot still skipped its pool.' },
        { text: 'Setting `<postgresql.version>42.7.14</postgresql.version>` in the POM\'s `<properties>` changes the driver version that the parent manages', correct: true, why: 'The parent inherits the `spring-boot-dependencies` BOM, which holds one version property per library. `dependency:list` showed 42.7.15 by default and 42.7.14 with the property. If you import the BOM with `<scope>import</scope>` instead of inheriting the parent, the property has no effect; declare the version in your own `<dependencyManagement>` before the import. Boot 2.x manages versions the same way.' },
        { text: 'The application class also needs `@SpringBootApplication(exclude = DataSourceAutoConfiguration.class)`, or Boot creates a second pool', correct: false, why: 'Exclusion removes an auto-configuration completely; it is meant for features you do not want at all. The back-off had already happened, as the report shows, and the context held exactly one `DataSource`.' },
      ],
    },
    {
      id: 'cert-2v07222-12',
      exam: '2V0-72.22',
      type: 'order',
      prompt: '`order-service` reads `rasoi.delivery.fee`, and every source below sets that key to a different value. The jar is started from a directory that contains a `config/` folder, with the `prod` profile active. Put the sources in order of precedence, starting with the source whose value wins.',
      items: [
        '`--rasoi.delivery.fee=...`, a command-line argument',
        '`-Drasoi.delivery.fee=...`, a Java system property',
        'The environment variable `RASOI_DELIVERY_FEE`',
        '`config/application-prod.properties` in the working directory',
        '`config/application.properties` in the working directory',
        '`application-prod.properties` inside the jar',
        '`application.properties` inside the jar',
        'A file loaded with `@PropertySource` on a `@Configuration` class',
      ],
      why: 'The run gave each source its own value and printed the property sources of the `Environment` in this order; removing the winning source each time handed the value to the next one. The order lets outer layers override packaged defaults without a rebuild: arguments, system properties and environment variables beat every file, files outside the jar beat files inside it, and within each group the profile-specific file beats the plain one. `@PropertySource` files come after all config data, and they are added too late for `logging.*` and `spring.main.*`. `SPRING_APPLICATION_JSON` sits between the command line and system properties. Boot 2.4 introduced this order of files, so the exam\'s Boot 2.5 and 2.7 agree with Boot 4.2; up to Boot 2.3, a profile-specific file inside the jar beat `application.properties` outside it ([lesson 3.3](#/learn/m03/l3-3)).',
    },
    {
      id: 'cert-2v07222-13',
      exam: '2V0-72.22',
      type: 'multi',
      prompt: 'A Boot 4.2 service with `spring-boot-starter-webmvc` and `spring-boot-starter-actuator`, and without Spring Security, contains the two beans below. Its only Actuator setting is `management.endpoints.web.exposure.include=health,metrics`. The PaySetu sandbox is down, and `orderPlaced()` has run three times. Which statements are true? Select all that apply.',
      lang: 'java',
      code: `@Component
public class PaySetuHealthIndicator implements HealthIndicator {
    private final PaySetuClient paySetu;

    public PaySetuHealthIndicator(PaySetuClient paySetu) {
        this.paySetu = paySetu;
    }

    @Override
    public Health health() {
        return paySetu.ping()
                ? Health.up().build()
                : Health.down().withDetail("sandbox", "unreachable").build();
    }
}

@Component
public class OrderMetrics {
    private final Counter placed;

    public OrderMetrics(MeterRegistry registry) {
        this.placed = Counter.builder("rasoi.orders.placed").tag("store", "PNQ-BANER").register(registry);
    }

    public void orderPlaced() {
        placed.increment();
    }
}`,
      options: [
        { text: '`GET /actuator/health` answers 503 with `"status":"DOWN"` and does not show the `sandbox` detail', correct: true, why: 'Boot combines all indicators into the most severe status, and `DOWN` maps to 503. `show-details` defaults to `never`, so the run returned only `{"groups":["liveness","readiness"],"status":"DOWN"}`. The interfaces moved in Boot 4: `HealthIndicator` and `Health` were in `org.springframework.boot.actuate.health` in Boot 2.x and 3.x, and are in `org.springframework.boot.health.contributor` now.' },
        { text: 'With `management.endpoint.health.show-details=always`, the response lists the indicator as `paySetu` with its `sandbox` detail', correct: true, why: 'Boot names a contributor after its bean name without the `HealthIndicator` suffix; the run showed `"paySetu":{"details":{"sandbox":"unreachable"},"status":"DOWN"}`. Details can reveal hosts and error messages, so use `when-authorized` on any endpoint that others can reach.' },
        { text: '`GET /actuator/health/readiness` also answers 503, so Kubernetes stops sending traffic to the pod', correct: false, why: 'Boot adds none of your indicators to the probe groups: readiness checks only `readinessState`, and the run answered 200 `UP`. With `management.endpoint.health.group.readiness.include=readinessState,paySetu` it answered 503; think twice before doing that for a dependency that every pod shares. Boot 4.2 enables the probe groups everywhere, while Boot 2.x enabled them only on Kubernetes or with `management.endpoint.health.probes.enabled=true` ([lesson 3.5](#/learn/m03/l3-5)).' },
        { text: '`GET /actuator/metrics/rasoi.orders.placed` reports a `COUNT` of 3 and lists `store` among the available tags', correct: true, why: 'The run returned `"measurements":[{"statistic":"COUNT","value":3.0}]` with `"availableTags":[{"tag":"store","values":["PNQ-BANER"]}]`, and `?tag=store:PNQ-BANER` narrows the result to one store. Boot 2.x records metrics with Micrometer too ([lesson 12.1](#/learn/m12/l12-1)).' },
        { text: '`GET /actuator/env` returns the configuration, because the starter exposes every endpoint over HTTP', correct: false, why: 'Only the endpoints in `exposure.include` are reachable over HTTP, and the default is `health` alone; the run answered 404 for `env` and for `info`. Boot 2.5 removed `info` from the default exposure, so the exam\'s versions behave the same.' },
        { text: 'Actuator asks for credentials on `/actuator/metrics`, because it secures its own endpoints', correct: false, why: 'Actuator authenticates nothing by itself: the run read the metrics without credentials. Protect the endpoints with a `SecurityFilterChain` that matches Boot\'s `EndpointRequest.toAnyEndpoint()`, or serve them on a management port that only the cluster can reach.' },
      ],
    },
    {
      id: 'cert-2v07222-14',
      exam: '2V0-72.22',
      type: 'match',
      prompt: '`OrderController` runs in a Boot 4.2 service with `spring-boot-starter-webmvc` and `spring-boot-starter-validation`. `PlaceOrder` is a record with `@NotBlank String storeCode`, `@NotBlank String sku` and `@Positive int quantity`, and only the order `RR-PNQ-2027-000123` exists. Match each request with the status it gets.',
      lang: 'java',
      code: `@RestController
@RequestMapping("/orders")
public class OrderController {
    private final OrderService orders;

    public OrderController(OrderService orders) {
        this.orders = orders;
    }

    @GetMapping("/{orderNumber}")
    public ResponseEntity<OrderView> get(@PathVariable String orderNumber) {
        return ResponseEntity.of(orders.find(orderNumber));   // Optional<OrderView>
    }

    @PostMapping(consumes = MediaType.APPLICATION_JSON_VALUE)
    @ResponseStatus(HttpStatus.CREATED)
    public OrderView place(@Valid @RequestBody PlaceOrder request) {
        return orders.place(request);
    }

    @DeleteMapping("/{orderNumber}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void cancel(@PathVariable String orderNumber) {
        orders.cancel(orderNumber);
    }
}`,
      pairs: [
        { left: '`GET /orders/RR-PNQ-2027-000123`', right: '`200 OK`' },
        { left: '`GET /orders/RR-PNQ-2027-999999`', right: '`404 Not Found`' },
        { left: '`POST /orders` with a complete JSON body', right: '`201 Created`' },
        { left: '`POST /orders` with a JSON body that has no `sku`', right: '`400 Bad Request`' },
        { left: '`POST /orders` with `Content-Type: text/plain`', right: '`415 Unsupported Media Type`' },
        { left: '`PUT /orders/RR-PNQ-2027-000123`', right: '`405 Method Not Allowed`' },
        { left: '`DELETE /orders/RR-PNQ-2027-000123`', right: '`204 No Content`' },
      ],
      why: '`ResponseEntity.of(Optional)` turns an empty `Optional` into a 404 without a body. `@ResponseStatus` fixes the status of a normal return: 201 for the `POST` and 204 for the `void` `DELETE`. A missing `sku` fails `@Valid` with `MethodArgumentNotValidException`, so the method never runs and the client gets 400. The `consumes` condition rejects `text/plain` with 415, and a path that is mapped only for other methods gives 405 with the header `Allow: GET, DELETE`. A `GET` with `Accept: application/xml` got 406, because no converter writes XML. The run returned exactly these statuses, and Framework 5.3 maps the same requests to the same statuses ([lesson 4.2](#/learn/m04/l4-2)).',
    },
    {
      id: 'cert-2v07222-15',
      exam: '2V0-72.22',
      type: 'order',
      prompt: '`order-service` registers the servlet filter `TraceFilter` and a `HandlerInterceptor`, added through `WebMvcConfigurer.addInterceptors`. Put the steps in the order they happen for a valid `POST /orders`.',
      lang: 'java',
      code: `public class TraceFilter extends OncePerRequestFilter {
    private static final Logger log = LoggerFactory.getLogger(TraceFilter.class);

    @Override
    protected void doFilterInternal(HttpServletRequest request, HttpServletResponse response,
            FilterChain chain) throws ServletException, IOException {
        log.info("filter: before");
        chain.doFilter(request, response);
        log.info("filter: after");
    }
}

@RestController
public class OrderController {
    // constructor omitted

    @PostMapping("/orders")
    @ResponseStatus(HttpStatus.CREATED)
    public OrderView place(@Valid @RequestBody PlaceOrder request) {
        return orders.place(request);
    }
}`,
      items: [
        '`TraceFilter` logs `filter: before`',
        '`preHandle` runs and receives the `place` handler method',
        'The JSON body is read into `PlaceOrder` and validated',
        '`place` runs',
        'The returned `OrderView` is written to the response as JSON',
        '`postHandle` runs',
        '`afterCompletion` runs',
        '`TraceFilter` logs `filter: after`',
      ],
      why: 'Filters wrap `DispatcherServlet`. Inside it, `doDispatch` asks the handler mappings for the handler method and its interceptors, then calls `preHandle`, which can stop the request. The handler adapter resolves the arguments: `RequestResponseBodyMethodProcessor` reads the body with `JacksonJsonHttpMessageConverter` and runs `@Valid`. For a `@ResponseBody` value the converter writes the body before `postHandle` runs, so `postHandle` can no longer change it; use a `ResponseBodyAdvice` for that. `afterCompletion` runs at the end in every case, exceptions included. The run traced exactly these eight steps. With an invalid body the trace skipped `place` and `postHandle`, and Tomcat then made an ERROR dispatch to `/error`. Framework 5.3 runs the same steps, with Jackson 2\'s `MappingJackson2HttpMessageConverter` ([lesson 4.2](#/learn/m04/l4-2)).',
    },
    {
      id: 'cert-2v07222-16',
      exam: '2V0-72.22',
      type: 'single',
      prompt: '`order-service` has the filter chain below. Rohan is authenticated with the role `CUSTOMER` only, and the controller\'s `cancel` method answers `204 No Content`. What does his `DELETE /orders/RR-BLR-2027-000456` return?',
      lang: 'java',
      code: `@Bean
SecurityFilterChain api(HttpSecurity http) throws Exception {
    http.authorizeHttpRequests(auth -> auth
            .requestMatchers("/actuator/health/**").permitAll()
            .requestMatchers("/orders/**").authenticated()
            .requestMatchers(HttpMethod.DELETE, "/orders/**").hasRole("STAFF")
            .anyRequest().denyAll())
        .httpBasic(withDefaults());
    return http.build();
}`,
      options: [
        { text: '`204`: `/orders/**` matches first and needs only authentication', correct: true, why: 'Spring Security tries the rules of `authorizeHttpRequests` from top to bottom and applies the first matcher that fits, so the stricter `DELETE` rule is never reached. In the run, Rohan\'s request returned 204 and start-up gave no warning. Put specific rules before general ones ([lesson 8.3](#/learn/m08/l8-3)). Spring Security 5.x, which the exam guide covers, wrote this with `authorizeRequests()` and `antMatchers`, and the first match decided there too.' },
        { text: '`403`: the `DELETE` rule requires `ROLE_STAFF`', correct: false, why: 'That is the answer if the `DELETE` rule comes before `/orders/**`. Rules are not combined: the first one that matches decides.' },
        { text: '`401`: rules that name an HTTP method are checked before rules that name only a path', correct: false, why: 'There is no such precedence; the order of declaration decides. Rohan is authenticated anyway, so a 401 cannot happen here.' },
        { text: 'Start-up fails, because the `DELETE` rule can never match', correct: false, why: 'Spring Security 7 rejects a rule declared after `anyRequest()`, but it does not check whether one matcher hides another. The application started and served the request.' },
      ],
    },
    {
      id: 'cert-2v07222-17',
      exam: '2V0-72.22',
      type: 'multi',
      prompt: 'The security configuration class of `catalogue-service` (Boot 4.2, Spring Security 7.2) carries `@EnableMethodSecurity`. A user whose only authority is `SCOPE_orders:read` calls the injected `CatalogueService` bean. Which statements are true?',
      lang: 'java',
      code: `@Service
public class CatalogueService {
    @PreAuthorize("hasAuthority('SCOPE_catalogue:write')")
    public void updatePrice(String sku, BigDecimal price) { ... }

    public void updatePrices(Map<String, BigDecimal> prices) {
        prices.forEach(this::updatePrice);
    }
}`,
      options: [
        { text: '`updatePrice` throws `AuthorizationDeniedException`, a subclass of `AccessDeniedException`, which a web request turns into `403`', correct: true, why: 'The injected bean was a CGLIB proxy (`CatalogueService$$SpringCGLIB$$0` in the run), and the direct call failed with `org.springframework.security.authorization.AuthorizationDeniedException`. That subclass arrived in Spring Security 6.3; 5.x threw `AccessDeniedException` itself.' },
        { text: '`updatePrices` changes every price without any check, because `this::updatePrice` calls the object, not the proxy', correct: true, why: 'Method security is advice on a proxy, like `@Transactional`, so self-invocation skips it: the run\'s `updatePrices` call finished without an exception. Check `updatePrices` too, or move `updatePrice` to another bean ([lesson 2.4](#/learn/m02/l2-4)).' },
        { text: 'Without `@EnableMethodSecurity`, Boot would still enforce `@PreAuthorize`, because Spring Security is on the classpath', correct: false, why: 'Boot does not switch method security on. With the annotation removed, the same direct call succeeded in the run: `@PreAuthorize` was ignored.' },
        { text: 'Spring Security 7 needs `@EnableGlobalMethodSecurity(prePostEnabled = true)` to read `@PreAuthorize`', correct: false, why: 'That is the 5.x way the exam guide shows. In 7.2.1 `@EnableGlobalMethodSecurity` is still in the jar but deprecated; `@EnableMethodSecurity` replaces it and has `prePostEnabled = true` by default.' },
        { text: 'For a JWT whose `scope` claim contains `catalogue:write`, the check passes, because the resource server maps each scope to an authority with the prefix `SCOPE_`', correct: true, why: '`JwtGrantedAuthoritiesConverter` turns the `scope` (or `scp`) claim into `SCOPE_` authorities by default, which is why the expression names `SCOPE_catalogue:write` ([lesson 8.5](#/learn/m08/l8-5)).' },
      ],
    },
    {
      id: 'cert-2v07222-18',
      exam: '2V0-72.22',
      type: 'multi',
      prompt: '`OrderControllerTest` is annotated `@WebMvcTest(OrderController.class)` and declares `@MockitoBean OrderService orders`. The application also has `ApiErrors` (`@RestControllerAdvice`), `CatalogueService` (`@Service`) and `SecurityConfig`, a `@Configuration` class that declares your `SecurityFilterChain` bean. Which are in the test\'s application context?',
      options: [
        { text: '`OrderController`, with the `OrderService` mock injected', correct: true, why: 'The slice registers the controllers you name, and `@MockitoBean` adds a Mockito mock for the type the controller needs. The run listed `orderController` and the mock of `OrderService`.' },
        { text: '`ApiErrors`', correct: true, why: '`@WebMvcTest` includes `@ControllerAdvice` beans, so the test sees the same error responses as production. The run listed `apiErrors`.' },
        { text: 'A `MockMvcTester` bean, ready to inject', correct: true, why: 'With AssertJ on the test classpath (it comes with `spring-boot-starter-test`), Boot auto-configures `MockMvcTester` next to `MockMvc`. It arrived in Framework 6.2 and Boot 3.4; with the older versions of the exam guide you use `MockMvc` with `perform` and `andExpect` ([lesson 9.2](#/learn/m09/l9-2)).' },
        { text: '`SecurityConfig` and the `SecurityFilterChain` it declares', correct: false, why: 'The slice picks up only web components (controllers, advice, filters, converters, interceptors, `WebMvcConfigurer` beans), not `@Configuration` classes, so your chain is missing and Boot\'s default chain applies: the run listed only `defaultSecurityFilterChain`. Add `@Import(SecurityConfig.class)` to test your own rules.' },
        { text: '`CatalogueService`', correct: false, why: 'Services, repositories and other components are left out of a web slice; that is what makes it start quickly. The run found no `CatalogueService` bean. In Boot 4 the annotation lives in `org.springframework.boot.webmvc.test.autoconfigure`; Boot 2.x had it in `org.springframework.boot.test.autoconfigure.web.servlet`.' },
      ],
    },
    {
      id: 'cert-2v07222-19',
      exam: '2V0-72.22',
      type: 'short',
      prompt: 'Five test classes run in one build. `CacheATest` and `CacheBTest` are plain `@SpringBootTest` classes. `CacheCTest` and `CacheDTest` are the same but each declares `@MockitoBean PaySetuClient payments;`. `CacheETest` declares `@MockitoBean PaySetuClient paySetu;`. Nothing else differs. How many application contexts does the test run create?',
      accept: ['3', 'three', '/^(3|three)( (application )?contexts?)?$/i'],
      answer: '3: one for A and B, one shared by C and D, and one for E',
      why: 'The test context cache keys each context by its configuration, including the bean overrides a class declares. C and D declare the same override, so they share a context. E mocks the same type through a field with another name, and for a by-type `@MockitoBean` the field name is part of the key, so E gets its own. The run\'s cache statistics ended with `size = 3, missCount = 3`. Keep mock declarations identical, or move them into a shared base class, to avoid extra start-ups ([lesson 9.2](#/learn/m09/l9-2)). With Boot 2.x\'s `@MockBean`, which the exam guide covers, each distinct set of mocks also meant another context.',
    },
    {
      id: 'cert-2v07222-20',
      exam: '2V0-72.22',
      type: 'short',
      prompt: 'A Boot 4.2 service declares the bean below and sets `management.endpoint.health.show-components=always`. Under which key does its status appear inside `components` in the JSON of `GET /actuator/health`? Type the key.',
      lang: 'java',
      code: `import org.springframework.boot.health.contributor.Health;
import org.springframework.boot.health.contributor.HealthIndicator;
import org.springframework.stereotype.Component;

@Component
class PaySetuHealthIndicator implements HealthIndicator {
    @Override
    public Health health() {
        return Health.up().withDetail("sandbox", "reachable").build();
    }
}`,
      accept: ['paySetu', '/^"?paySetu"?$/i'],
      answer: '`paySetu`: the bean name `paySetuHealthIndicator` without the suffix `HealthIndicator`',
      why: 'Boot registers each `HealthIndicator` bean as a health contributor named after the bean, without the suffix `HealthIndicator` (or `HealthContributor`). The run returned `"paySetu":{"status":"UP"}` next to `diskSpace`, `livenessState`, `ping`, `readinessState` and `ssl`; the detail stays hidden because `show-details` defaults to `never`. Boot 4 moved these types to `org.springframework.boot.health.contributor`; Boot 2.x, which the exam guide covers, had them in `org.springframework.boot.actuate.health`, with the same naming rule ([lesson 3.5](#/learn/m03/l3-5)).',
    },
  ],
};
