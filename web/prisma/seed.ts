import "dotenv/config";
import bcrypt from "bcryptjs";
import { PrismaLibSql } from "@prisma/adapter-libsql";
import { PrismaClient } from "../src/generated/prisma/client";

const prisma = new PrismaClient({
  adapter: new PrismaLibSql({ url: process.env.DATABASE_URL ?? "file:./dev.db" }),
});

type Locale = "fr" | "en" | "ar";
const PHOTO = "/figma/photos/field-collage.png";

// Crops of the single field photo, copied from the Figma image fills.
const crops = [
  { cropW: 268.91, cropH: 291.94, cropX: -5.04, cropY: -103.23 },
  { cropW: 359.55, cropH: 390.09, cropX: -148.03, cropY: -142.24 },
  { cropW: 362.61, cropH: 393.48, cropX: -256.66, cropY: -143.48 },
];

const gallery: Record<Locale, [string, string][]> = {
  fr: [
    ["CHAMBRE FROIDE", "Un stockage lisible et sous contrôle"],
    ["INSTALLATION", "Pose et calibrage sur site"],
    ["MATÉRIEL", "Des capteurs discrets et précis"],
  ],
  en: [
    ["COLD ROOM", "Storage that is clear and under control"],
    ["INSTALLATION", "On-site fitting and calibration"],
    ["HARDWARE", "Discreet, accurate sensors"],
  ],
  ar: [
    ["غرفة التبريد", "تخزين واضح وتحت السيطرة"],
    ["التركيب", "تركيب ومعايرة في الموقع"],
    ["المعدات", "مستشعرات دقيقة وغير ملفتة"],
  ],
};

const equipment: Record<Locale, [string, string, string, string][]> = {
  fr: [
    ["camera", "PORTES & STOCKS", "Caméras intelligentes", "Surveillez l’ouverture des portes, les mouvements et l’état de vos stocks, même à distance."],
    ["wind", "DÉTECTION PRÉCOCE", "Nez électronique", "Détectez les premiers signes d’altération et les odeurs anormales avant qu’ils n’affectent vos produits."],
    ["waterdrop", "FRAÎCHEUR PRÉSERVÉE", "Capteur d’humidité", "Maintenez le niveau d’humidité idéal pour préserver la fraîcheur et éviter la condensation."],
    ["thermometer", "PRÉCISION ±0,5 °C", "Sondes de température", "Mesurez en continu la température de chaque réfrigérateur et chambre froide, avec alertes instantanées."],
  ],
  en: [
    ["camera", "DOORS & STOCK", "Smart cameras", "Watch door openings, movement and the state of your stock, even remotely."],
    ["wind", "EARLY DETECTION", "Electronic nose", "Spot the first signs of spoilage and unusual odours before they affect your products."],
    ["waterdrop", "FRESHNESS KEPT", "Humidity sensor", "Hold the ideal humidity level to keep products fresh and avoid condensation."],
    ["thermometer", "ACCURACY ±0.5 °C", "Temperature probes", "Measure the temperature of every fridge and cold room continuously, with instant alerts."],
  ],
  ar: [
    ["camera", "الأبواب والمخزون", "كاميرات ذكية", "راقب فتح الأبواب والحركة وحالة مخزونك، حتى عن بُعد."],
    ["wind", "كشف مبكر", "أنف إلكتروني", "اكتشف أولى علامات التلف والروائح غير العادية قبل أن تؤثر على منتجاتك."],
    ["waterdrop", "نضارة محفوظة", "مستشعر الرطوبة", "حافظ على مستوى الرطوبة المثالي للحفاظ على النضارة وتجنب التكثف."],
    ["thermometer", "دقة ±0.5 °م", "مجسات الحرارة", "قِس حرارة كل ثلاجة وغرفة تبريد باستمرار، مع تنبيهات فورية."],
  ],
};

const steps: Record<Locale, [string, string][]> = {
  fr: [
    ["Audit sur site", "Nous identifions les points critiques et dimensionnons votre kit."],
    ["Installation pro", "Pose, câblage et calibrage par nos techniciens, sous 48 h."],
    ["Suivi continu", "Alertes, rapports et maintenance depuis votre tableau de bord."],
  ],
  en: [
    ["On-site audit", "We find the critical points and size your kit."],
    ["Pro installation", "Fitting, wiring and calibration by our technicians, within 48 h."],
    ["Ongoing monitoring", "Alerts, reports and maintenance from your dashboard."],
  ],
  ar: [
    ["معاينة في الموقع", "نحدد النقاط الحرجة ونختار المعدات المناسبة لك."],
    ["تركيب احترافي", "تركيب وتوصيل ومعايرة على يد تقنيينا خلال 48 ساعة."],
    ["متابعة مستمرة", "تنبيهات وتقارير وصيانة من لوحة التحكم الخاصة بك."],
  ],
};

type PlanSeed = {
  slug: string; name: string; badge: string; priceDa: number; period: string;
  description: string; features: string[]; cta: string; featured: boolean;
};

const plans: Record<Locale, PlanSeed[]> = {
  fr: [
    { slug: "purchase", name: "Achat & installation", badge: "LE PLUS FLEXIBLE", priceDa: 39900, period: "paiement unique",
      description: "Le matériel est à vous. Nous nous occupons de tout, de l’audit à la mise en service.",
      features: ["Matériel et installation inclus", "Calibrage et formation de l’équipe", "Garantie matériel 12 mois", "Accès à l’application WarnIce"],
      cta: "Demander un devis", featured: false },
    { slug: "care", name: "Abonnement Care", badge: "SANS INVESTISSEMENT INITIAL", priceDa: 4900, period: "par mois",
      description: "Une solution clé en main : matériel, cloud, alertes et maintenance réunis dans un seul abonnement.",
      features: ["Matériel installé et entretenu", "Alertes SMS, e-mail et WhatsApp", "Rapports de conformité mensuels", "Maintenance prioritaire incluse"],
      cta: "Choisir l’abonnement", featured: true },
  ],
  en: [
    { slug: "purchase", name: "Purchase & installation", badge: "MOST FLEXIBLE", priceDa: 39900, period: "one-off payment",
      description: "The hardware is yours. We handle everything, from the audit to commissioning.",
      features: ["Hardware and installation included", "Calibration and team training", "12-month hardware warranty", "Access to the WarnIce app"],
      cta: "Request a quote", featured: false },
    { slug: "care", name: "Care subscription", badge: "NO UPFRONT INVESTMENT", priceDa: 4900, period: "per month",
      description: "A turnkey solution: hardware, cloud, alerts and maintenance in a single subscription.",
      features: ["Hardware installed and maintained", "SMS, e-mail and WhatsApp alerts", "Monthly compliance reports", "Priority maintenance included"],
      cta: "Choose the subscription", featured: true },
  ],
  ar: [
    { slug: "purchase", name: "الشراء والتركيب", badge: "الأكثر مرونة", priceDa: 39900, period: "دفعة واحدة",
      description: "المعدات ملكك. نتكفل بكل شيء، من المعاينة إلى التشغيل.",
      features: ["المعدات والتركيب مشمولان", "المعايرة وتدريب الفريق", "ضمان المعدات 12 شهرًا", "الوصول إلى تطبيق WarnIce"],
      cta: "اطلب عرض سعر", featured: false },
    { slug: "care", name: "اشتراك Care", badge: "بدون استثمار أولي", priceDa: 4900, period: "شهريًا",
      description: "حل متكامل: المعدات والسحابة والتنبيهات والصيانة في اشتراك واحد.",
      features: ["معدات مركّبة ومصانة", "تنبيهات SMS والبريد وواتساب", "تقارير مطابقة شهرية", "صيانة ذات أولوية مشمولة"],
      cta: "اختر الاشتراك", featured: true },
  ],
};

async function main() {
  const locales: Locale[] = ["fr", "en", "ar"];

  await prisma.$transaction([
    prisma.galleryItem.deleteMany(),
    prisma.equipment.deleteMany(),
    prisma.serviceStep.deleteMany(),
    prisma.plan.deleteMany(),
    prisma.contactChannel.deleteMany(),
  ]);

  for (const locale of locales) {
    await prisma.galleryItem.createMany({
      data: gallery[locale].map(([category, title], i) => ({
        locale, order: i, category, title, imageUrl: PHOTO, ...crops[i],
      })),
    });
    await prisma.equipment.createMany({
      data: equipment[locale].map(([icon, tag, name, description], i) => ({ locale, order: i, icon, tag, name, description })),
    });
    await prisma.serviceStep.createMany({
      data: steps[locale].map(([title, description], i) => ({ locale, order: i, title, description })),
    });
    await prisma.plan.createMany({
      data: plans[locale].map((p, i) => ({ ...p, locale, order: i, features: JSON.stringify(p.features) })),
    });
  }

  await prisma.contactChannel.createMany({
    data: [
      { order: 0, kind: "phone", value: "0540445030  /  0541409031", href: "tel:+213540445030" },
      { order: 1, kind: "email", value: "WarnIce@gmail.com", href: "mailto:WarnIce@gmail.com" },
      { order: 2, kind: "instagram", value: "@WarnIce", href: "https://instagram.com/warnice" },
      { order: 3, kind: "facebook", value: "@WarnIce", href: "https://facebook.com/warnice" },
    ],
  });

  // Demo cold room with 24 h of hourly readings (values from the design: -18,1 °C, 61 %).
  await prisma.coldRoom.deleteMany({ where: { slug: "chambre-froide-02" } });
  const room = await prisma.coldRoom.create({
    data: {
      slug: "chambre-froide-02", name: "Chambre froide 02",
      tempMin: -20, tempMax: -16, tempAlert: -12, humidityMin: 55, humidityMax: 70,
      cameraFeeds: 2, doorClosed: true, noseStatus: "OK",
    },
  });
  const now = Date.now();
  const pattern = [-18.4, -18.2, -18.0];
  await prisma.sensorReading.createMany({
    data: Array.from({ length: 24 }, (_, i) => ({
      roomId: room.id,
      temperature: i === 23 ? -18.1 : pattern[i % 3],
      humidity: i === 23 ? 61 : 60 + (i % 3),
      recordedAt: new Date(now - (23 - i) * 3600_000),
    })),
  });

  const adminEmail = process.env.ADMIN_EMAIL;
  const adminPassword = process.env.ADMIN_PASSWORD;
  if (adminEmail && adminPassword) {
    const passwordHash = await bcrypt.hash(adminPassword, 12);
    await prisma.user.upsert({
      where: { email: adminEmail.toLowerCase() },
      update: { role: "ADMIN" },
      create: { name: "WarnIce Admin", email: adminEmail.toLowerCase(), passwordHash, role: "ADMIN" },
    });
    console.log(`Admin account: ${adminEmail}`);
  } else {
    console.log("ADMIN_EMAIL / ADMIN_PASSWORD not set: no admin account created.");
  }

  console.log("Seed complete.");
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
