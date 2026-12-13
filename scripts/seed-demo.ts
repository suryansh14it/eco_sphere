/**
 * EcoSphere demo seed.
 *
 * Fills an empty dev database with a screenshot-ready dataset:
 *   - 1 government official, 3 NGOs, 10 community members
 *   - 10 NGO volunteer projects (open / live / completed) + 3 government projects
 *   - volunteer memberships, project workspaces (media, documents, notices, attendance)
 *   - funding requests in every stage (submitted / approved / funded)
 *   - 10 public issues with confirmations, AI validation and timelines
 *
 * Usage:
 *   pnpm seed
 *
 * Reads MONGODB_URI from .env.local (falls back to .env), or from the shell.
 * Re-running only replaces documents owned by the demo accounts, so real
 * accounts in the same database are left untouched.
 *
 * Demo logins (password: Demo@1234)
 *   Government  gov@ecosphere.dev
 *   NGO         ngo@ecosphere.dev
 *   Community   user@ecosphere.dev
 */

import dotenv from "dotenv";
import path from "node:path";

dotenv.config({ path: path.resolve(process.cwd(), ".env.local") });
dotenv.config();

const DEMO_PASSWORD = "Demo@1234";
const DAY = 24 * 60 * 60 * 1000;

const daysAgo = (n: number) => new Date(Date.now() - n * DAY);
const hoursAgo = (n: number) => new Date(Date.now() - n * 60 * 60 * 1000);

/** Deterministic PRNG so repeated seeds produce the same-looking dataset. */
function makeRandom(seed: number) {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const rand = makeRandom(20261212);
const pick = <T,>(arr: T[]) => arr[Math.floor(rand() * arr.length)];

const unsplash = (id: string, w = 1200) =>
  `https://images.unsplash.com/${id}?auto=format&fit=crop&w=${w}&q=70`;

const PHOTOS = {
  mangrove: [
    unsplash("photo-1441974231531-c6227db76b6e"),
    unsplash("photo-1470071459604-3b5ec3a7fe05"),
    unsplash("photo-1511497584788-876760111969"),
  ],
  lake: [
    unsplash("photo-1506744038136-46273834b3fb"),
    unsplash("photo-1497436072909-60f360e1d4b1"),
    unsplash("photo-1469474968028-56623f02e42e"),
  ],
  compost: [
    unsplash("photo-1416879595882-3373a0480b5b"),
    unsplash("photo-1466692476868-aef1dfb1e735"),
  ],
  forest: [
    unsplash("photo-1448375240586-882707db888b"),
    unsplash("photo-1472214103451-9374bd1c798e"),
    unsplash("photo-1500530855697-b586d89ba3ee"),
  ],
  river: [
    unsplash("photo-1437482078695-73f5ca6c96e2"),
    unsplash("photo-1470252649378-9c29740c9fa8"),
    unsplash("photo-1500375592092-40eb2168fd21"),
  ],
  school: [
    unsplash("photo-1509062522246-3755977927d7"),
    unsplash("photo-1497633762265-9d179a990aa6"),
  ],
  nursery: [
    unsplash("photo-1466692476868-aef1dfb1e735"),
    unsplash("photo-1416879595882-3373a0480b5b"),
  ],
  birds: [
    unsplash("photo-1444464666168-49d633b86797"),
    unsplash("photo-1452570053594-1b985d6ea890"),
  ],
  chennai: [
    unsplash("photo-1518005020951-eccb494ad742"),
    unsplash("photo-1477959858617-67f85cf4f1df"),
  ],
  temple: [
    unsplash("photo-1524492412937-b28074a5d7da"),
    unsplash("photo-1548013146-72479768bada"),
  ],
  park: [
    unsplash("photo-1501854140801-50d01698950b"),
    unsplash("photo-1441974231531-c6227db76b6e"),
  ],
  delhi: [
    unsplash("photo-1587474260584-136574528ed5"),
    unsplash("photo-1597040663342-45b6d3e1e3e5"),
  ],
  market: [
    unsplash("photo-1488459716781-31db52582fe9"),
    unsplash("photo-1542838132-92c53300491e"),
  ],
  issueWaste: [
    unsplash("photo-1530587191325-3db32d826c18", 900),
    unsplash("photo-1604187351574-c75ca79f5807", 900),
  ],
  issueWater: [
    unsplash("photo-1504893524553-b855bce32c67", 900),
    unsplash("photo-1500534623283-312aade485b7", 900),
  ],
  issueTrees: [
    unsplash("photo-1502082553048-f009c37129b9", 900),
    unsplash("photo-1513836279014-a89f7a76ae86", 900),
  ],
  issueAir: [
    unsplash("photo-1516939884455-1445c8652f83", 900),
  ],
};

const avatar = (n: number) => `https://i.pravatar.cc/160?img=${n}`;

async function main() {
  // Load env first, then import the app models so @/lib/mongodb sees MONGODB_URI.
  const mongoose = (await import("mongoose")).default;
  const { default: connectDB } = await import("@/lib/mongodb");
  const { default: User } = await import("@/models/User");
  const { default: Project } = await import("@/models/Project");
  const { default: ProjectMember } = await import("@/models/ProjectMember");
  const { default: ManagedProject, ManagedAttendance } = await import("@/models/ManagedProject");
  const { default: NGOLocalInitiative } = await import("@/models/NgoFundRequest");
  const { default: Issue } = await import("@/models/Issue");
  const { default: IssueUpdate } = await import("@/models/IssueUpdate");
  const { default: RewardRedemption } = await import("@/models/RewardRedemption");
  const { heuristicProjectValidation } = await import("@/lib/project-validation");

  await connectDB();
  const dbName = mongoose.connection.db?.databaseName || "unknown";
  console.log(`\n🌱 Seeding EcoSphere demo data into "${dbName}"...`);

  // ---------------------------------------------------------------- cleanup
  const demoEmails = [
    "gov@ecosphere.dev",
    "ngo@ecosphere.dev",
    "prakriti@ecosphere.dev",
    "neer@ecosphere.dev",
    "user@ecosphere.dev",
    "isha@ecosphere.dev",
    "kabir@ecosphere.dev",
    "diya@ecosphere.dev",
    "vivaan@ecosphere.dev",
    "meher@ecosphere.dev",
    "arjun@ecosphere.dev",
    "zoya@ecosphere.dev",
    "aditya@ecosphere.dev",
    "naina@ecosphere.dev",
  ];

  const oldUsers = await User.find({ email: { $in: demoEmails } }).select("_id").lean();
  const oldIds = oldUsers.map((u: any) => String(u._id));

  const oldProjects = oldIds.length
    ? await Project.find({
        $or: [{ "ngo.id": { $in: oldIds } }, { "ngo.email": "gov@ecosphere.dev" }],
      })
        .select("_id")
        .lean()
    : [];
  const oldProjectIds = oldProjects.map((p: any) => String(p._id));
  const oldKeys = oldProjectIds.map((id) => `volunteer-${id}`);

  const oldIssues = oldIds.length
    ? await Issue.find({
        $or: [{ "reporter.id": { $in: oldIds } }, { "assignedNgo.id": { $in: oldIds } }],
      })
        .select("_id")
        .lean()
    : [];
  const oldIssueIds = oldIssues.map((i: any) => String(i._id));

  await Promise.all([
    oldProjectIds.length ? ProjectMember.deleteMany({ projectId: { $in: oldProjectIds } }) : null,
    oldKeys.length ? ManagedAttendance.deleteMany({ key: { $in: oldKeys } }) : null,
    ManagedProject.deleteMany(
      oldIds.length || oldKeys.length
        ? { $or: [{ ngoId: { $in: oldIds } }, { key: { $in: oldKeys } }] }
        : { key: "__none__" }
    ),
    oldIds.length || oldProjectIds.length
      ? NGOLocalInitiative.deleteMany({
          $or: [{ ngoId: { $in: oldIds } }, { projectId: { $in: oldProjectIds } }],
        })
      : null,
    oldIssueIds.length ? IssueUpdate.deleteMany({ issueId: { $in: oldIssueIds } }) : null,
    oldIssueIds.length ? Issue.deleteMany({ _id: { $in: oldIssueIds } }) : null,
    oldIds.length ? RewardRedemption.deleteMany({ userId: { $in: oldIds } }) : null,
    oldProjectIds.length ? Project.deleteMany({ _id: { $in: oldProjectIds } }) : null,
    oldIds.length ? User.deleteMany({ _id: { $in: oldIds } }) : null,
  ]);

  // ---------------------------------------------------------------- users
  const levelFor = (xp: number) => Math.floor(1 + Math.sqrt(xp / 10));

  const activity = (
    eventType: string,
    description: string,
    xpEarned: number,
    ago: number,
    impact?: { treesPlanted?: number; co2Offset?: number; waterSaved?: number }
  ) => ({ eventType, description, xpEarned, timestamp: hoursAgo(ago), environmentalImpact: impact });

  const gov = await User.create({
    email: "gov@ecosphere.dev",
    password: DEMO_PASSWORD,
    name: "Dr. Anirban Chatterjee",
    role: "government",
    department: "Environment & Climate Change",
    position: "Director, Kolkata Urban Greening Mission",
    governmentId: "WB-GOV-2026-014",
    phone: "+91 98300 11223",
    bio: "Leads Kolkata's urban greening, wetland protection and air-quality programmes.",
    isVerified: true,
    profileImage: avatar(47),
  });

  const ngoGreen = await User.create({
    email: "ngo@ecosphere.dev",
    password: DEMO_PASSWORD,
    name: "Ananya Sen",
    role: "ngo",
    organizationName: "Sabuj Bangla Foundation",
    registrationNumber: "WB/2016/0198421",
    focusAreas: ["waste management", "urban forests", "water bodies"],
    location: "Ballygunge, Kolkata",
    phone: "+91 98310 44556",
    bio: "Community-led wetland, lake and waste projects across Kolkata and the Sundarbans.",
    isVerified: true,
    profileImage: avatar(32),
  });

  const ngoPrakriti = await User.create({
    email: "prakriti@ecosphere.dev",
    password: DEMO_PASSWORD,
    name: "Arindam Ghosh",
    role: "ngo",
    organizationName: "Prakriti Raksha Trust",
    registrationNumber: "WB/2014/0077320",
    focusAreas: ["wildlife", "forest restoration", "climate education"],
    location: "Salt Lake, Kolkata",
    phone: "+91 98301 77881",
    bio: "Native-species nurseries, bird surveys and habitat restoration across southern Bengal.",
    isVerified: true,
    profileImage: avatar(12),
  });

  const ngoNeer = await User.create({
    email: "neer@ecosphere.dev",
    password: DEMO_PASSWORD,
    name: "Rituparna Das",
    role: "ngo",
    organizationName: "Neer Sathi Foundation",
    registrationNumber: "WB/2018/0114592",
    focusAreas: ["water conservation", "lake restoration", "sanitation"],
    location: "Behala, Kolkata",
    phone: "+91 98311 66554",
    bio: "Reviving the Adi Ganga and neighbourhood ponds with citizen groups.",
    isVerified: true,
    profileImage: avatar(5),
  });

  const communitySeed = [
    {
      email: "user@ecosphere.dev",
      name: "Arnab Mukherjee",
      city: "Ballygunge, Kolkata",
      interests: ["tree planting", "lake cleanups", "waste segregation"],
      xp: 7840,
      impact: { treesPlanted: 34, co2Offset: 268, waterSaved: 940 },
      achievements: ["first_project", "green_warrior", "quiz_master", "seven_day_streak"],
      image: 13,
    },
    { email: "isha@ecosphere.dev", name: "Ishani Roy", city: "Behala, Kolkata", interests: ["mangroves", "river cleanups"], xp: 4620, impact: { treesPlanted: 18, co2Offset: 140, waterSaved: 610 }, achievements: ["first_project", "coastal_guardian"], image: 44 },
    { email: "kabir@ecosphere.dev", name: "Kaushik Bose", city: "Salt Lake, Kolkata", interests: ["wildlife", "birding"], xp: 3920, impact: { treesPlanted: 12, co2Offset: 96, waterSaved: 280 }, achievements: ["first_project", "citizen_scientist"], image: 15 },
    { email: "diya@ecosphere.dev", name: "Diya Sengupta", city: "Tollygunge, Kolkata", interests: ["composting", "urban forests"], xp: 3380, impact: { treesPlanted: 22, co2Offset: 115, waterSaved: 330 }, achievements: ["first_project", "compost_champion"], image: 45 },
    { email: "vivaan@ecosphere.dev", name: "Bikram Das", city: "Howrah, West Bengal", interests: ["air quality", "river cleanups"], xp: 2950, impact: { treesPlanted: 9, co2Offset: 82, waterSaved: 190 }, achievements: ["first_project"], image: 11 },
    { email: "meher@ecosphere.dev", name: "Moumita Ghosh", city: "Barasat, North 24 Parganas", interests: ["school clubs", "waste audits"], xp: 2540, impact: { treesPlanted: 14, co2Offset: 61, waterSaved: 210 }, achievements: ["first_project", "youth_leader"], image: 24 },
    { email: "arjun@ecosphere.dev", name: "Arindam Naskar", city: "Jadavpur, Kolkata", interests: ["water bodies", "photography"], xp: 2210, impact: { treesPlanted: 7, co2Offset: 48, waterSaved: 260 }, achievements: ["first_project"], image: 51 },
    { email: "zoya@ecosphere.dev", name: "Zoya Khatun", city: "Metiabruz, Kolkata", interests: ["lake restoration", "cycling"], xp: 1880, impact: { treesPlanted: 11, co2Offset: 39, waterSaved: 170 }, achievements: ["first_project"], image: 26 },
    { email: "aditya@ecosphere.dev", name: "Aditya Bhowmik", city: "Dum Dum, Kolkata", interests: ["mangroves", "waste management"], xp: 1560, impact: { treesPlanted: 6, co2Offset: 31, waterSaved: 120 }, achievements: ["first_project"], image: 33 },
    { email: "naina@ecosphere.dev", name: "Nandini Bose", city: "Sonarpur, South 24 Parganas", interests: ["urban forests", "community gardens"], xp: 1240, impact: { treesPlanted: 8, co2Offset: 24, waterSaved: 95 }, achievements: ["first_project"], image: 20 },
  ];

  const community: any[] = [];
  for (const person of communitySeed) {
    const doc = await User.create({
      email: person.email,
      password: DEMO_PASSWORD,
      name: person.name,
      role: "user",
      location: person.city,
      interests: person.interests,
      phone: `+91 9${Math.floor(100000000 + rand() * 899999999)}`,
      bio: `Volunteering around ${person.interests[0]} in ${person.city.split(",")[0]}.`,
      isVerified: true,
      profileImage: avatar(person.image),
      xpPoints: person.xp,
      level: levelFor(person.xp),
      environmentalImpact: {
        treesPlanted: person.impact.treesPlanted,
        co2Offset: person.impact.co2Offset,
        waterSaved: person.impact.waterSaved,
      },
      achievements: person.achievements,
      completedItems: ["quiz-basics", "video-wetlands", "pdf-circularity"],
    });
    community.push(doc);
  }

  // Backdate the organisation accounts so "member since" reads like a real
  // operating history instead of today's seed run.
  await Promise.all([
    User.collection.updateOne({ email: "gov@ecosphere.dev" }, { $set: { createdAt: daysAgo(1180) } }),
    User.collection.updateOne({ email: "ngo@ecosphere.dev" }, { $set: { createdAt: daysAgo(1120) } }),
    User.collection.updateOne({ email: "prakriti@ecosphere.dev" }, { $set: { createdAt: daysAgo(1680) } }),
    User.collection.updateOne({ email: "neer@ecosphere.dev" }, { $set: { createdAt: daysAgo(870) } }),
  ]);
  for (let i = 0; i < community.length; i++) {
    await User.collection.updateOne(
      { email: community[i].email },
      { $set: { createdAt: daysAgo(120 + i * 27) } }
    );
  }

  // Give the primary demo account a visible activity feed.
  const demoUser = community[0];
  demoUser.activityHistory = [
    activity("project_joined", "Joined Sundarbans Mangrove Revival", 50, 26, { treesPlanted: 4 }),
    activity("tree_planted", "Planted 12 mangrove saplings at Gosaba", 120, 22, { treesPlanted: 12, co2Offset: 9 }),
    activity("quiz_completion", "Scored 92% in the Wetlands & Mangroves quiz", 40, 18, { co2Offset: 1 }),
    activity("project_joined", "Joined Rabindra Sarobar Lake Clean-up", 50, 14),
    activity("issue_reported", "Reported foam discharge at Rabindra Sarobar", 35, 11),
    activity("community_event", "Attended the Kolkata volunteer meet-up", 25, 8),
    activity("project_joined", "Joined Miyawaki Forest — Central Park", 50, 5),
    activity("educational_content", "Completed the circular economy reading list", 30, 2),
  ] as any;
  await demoUser.save();

  // Marketplace history for the primary demo account. The seeded XP above is
  // the remaining balance; these orders are older and already settled.
  const seededRedemptions = await RewardRedemption.create([
    {
      userId: String(demoUser._id),
      userName: demoUser.name,
      userEmail: demoUser.email,
      itemId: "seed-pencils",
      itemName: "Plantable Seed Pencils",
      category: "stationery",
      xpCost: 350,
      status: "delivered",
      deliveryNote: "Left with the Ballygunge society office",
    },
    {
      userId: String(demoUser._id),
      userName: demoUser.name,
      userEmail: demoUser.email,
      itemId: "enamel-pins",
      itemName: "Mangrove Leaf Pin",
      category: "accessories",
      xpCost: 400,
      status: "delivered",
    },
    {
      userId: String(demoUser._id),
      userName: demoUser.name,
      userEmail: demoUser.email,
      itemId: "organic-tee",
      itemName: "EcoSphere Organic Tee",
      category: "apparel",
      xpCost: 2400,
      status: "shipped",
      deliveryNote: "Size M, Ballygunge, Kolkata 700019",
    },
  ]);
  for (let i = 0; i < seededRedemptions.length; i++) {
    await RewardRedemption.collection.updateOne(
      { _id: seededRedemptions[i]._id },
      { $set: { createdAt: daysAgo([48, 26, 9][i]), updatedAt: daysAgo([44, 22, 6][i]) } }
    );
  }

  // ---------------------------------------------------------------- projects
  const owners: Record<string, any> = { green: ngoGreen, prakriti: ngoPrakriti, neer: ngoNeer, gov };
  const ownerIdentity = (key: string) => {
    const u = owners[key];
    return {
      id: String(u._id),
      name: u.role === "government" ? "Kolkata Municipal Corporation" : u.organizationName || u.name,
      email: u.email,
    };
  };

  type ProjectSeed = {
    owner: "green" | "prakriti" | "neer" | "gov";
    title: string;
    description: string;
    category: string;
    location: { address: string; district: string; state: string; latitude: number; longitude: number };
    roles: { title: string; description?: string; slots: number }[];
    status?: "open" | "completed";
    daysAgo: number;
    joined: number;
    progress: number;
    completedDaysAgo?: number;
    summary?: string;
    photos: string[];
    documents?: { title: string; url: string }[];
    notices?: { title: string; body: string }[];
    request?: {
      state: "submitted" | "approved" | "funded";
      funding: string;
      approved?: string;
      proposed: string;
      timeline: string;
      commission: string;
      summary: string;
      impact: string;
      plan: string;
      team: number;
      experience: string;
      note?: string;
      fundedDaysAgo?: number;
      unseen?: boolean;
    };
  };

  const projectSeeds: ProjectSeed[] = [
    {
      owner: "green",
      title: "Sundarbans Mangrove Revival",
      description:
        "Restoring 40 hectares of degraded mangrove buffer along the Gosaba creek with the forest department. Volunteers raise native saplings in the community nursery, replant eroded embankments, and map survival every fortnight.",
      category: "deforestation",
      location: { address: "Gosaba creek, Sundarbans", district: "South 24 Parganas", state: "West Bengal", latitude: 22.13, longitude: 88.8 },
      roles: [
        { title: "Field Volunteer", description: "Planting and embankment stabilisation", slots: 25 },
        { title: "Nursery Assistant", description: "Sapling care and seedling tracking", slots: 10 },
        { title: "GIS Mapping", description: "Plot and survival mapping with GPS", slots: 4 },
      ],
      daysAgo: 120,
      joined: 18,
      progress: 62,
      photos: PHOTOS.mangrove,
      documents: [
        { title: "Mangrove survival baseline survey", url: "https://www.w3.org/WAI/ER/tests/xhtml/testfiles/resources/pdf/dummy.pdf" },
        { title: "Plantation layout — Gosaba creek", url: "" },
      ],
      notices: [
        { title: "Next plantation drive", body: "Bus leaves from Sonarpur station at 5:30 AM on Sunday. Carry closed shoes and a refillable bottle." },
      ],
      request: {
        state: "submitted",
        funding: "₹32L",
        proposed: "₹32L",
        timeline: "18 months",
        commission: "8%",
        summary:
          "The Sundarbans buffer is the first line of defence for 4.2 lakh residents. This grant funds 40 hectares of mangrove restoration, a 25,000-sapling nursery and two years of survival monitoring.",
        impact: "40 hectares restored, 25,000 saplings, 12 villages protected from storm surges.",
        plan: "Q1 nursery + site prep; Q2–Q3 plantation drives; quarterly survival audits with the forest department; community watch groups in 12 villages.",
        team: 42,
        experience: "advanced",
      },
    },
    {
      owner: "green",
      title: "Rabindra Sarobar Lake Clean-up",
      description:
        "A citizen-led clean-up of the Rabindra Sarobar lakefront — plastic and floral waste removal, water-quality sampling, and an awareness drive with morning walkers and local clubs.",
      category: "water",
      location: { address: "Rabindra Sarobar lakefront", district: "Kolkata", state: "West Bengal", latitude: 22.5086, longitude: 88.3649 },
      roles: [
        { title: "Cleanup Crew", description: "Shoreline and floating waste collection", slots: 20 },
        { title: "Water Quality Monitor", description: "Sample pH, DO and turbidity", slots: 4 },
        { title: "Photography", description: "Document before/after and publish the audit", slots: 2 },
      ],
      daysAgo: 75,
      joined: 15,
      progress: 48,
      photos: PHOTOS.lake,
      documents: [{ title: "Water quality readings — week 4", url: "" }],
      notices: [
        { title: "Sunday 6 AM clean-up", body: "Meet at the Southern Avenue gate. Gloves and bags provided; bring your own water bottle." },
      ],
      request: {
        state: "approved",
        funding: "₹18L",
        approved: "₹18L",
        proposed: "₹18L",
        timeline: "12 months",
        commission: "7%",
        summary:
          "Funds two floating trash booms, monthly water-quality testing and a 12-month citizen stewardship programme around Rabindra Sarobar.",
        impact: "9 tonnes of waste diverted, 14 water-quality audits, 2,000 residents engaged.",
        plan: "Install booms in month 1, weekly shoreline drives, monthly lab testing, and a public dashboard of readings.",
        team: 26,
        experience: "intermediate",
        note: "Approved with a condition to publish monthly water-quality readings.",
      },
    },
    {
      owner: "green",
      title: "Waste-to-Wealth: Salt Lake Composting",
      description:
        "Setting up two community composting units that turn market waste into garden compost, run by resident volunteers and local self-help groups.",
      category: "waste",
      location: { address: "BD Market, Salt Lake Sector 1", district: "Kolkata", state: "West Bengal", latitude: 22.5867, longitude: 88.4171 },
      roles: [
        { title: "Compost Steward", description: "Daily aerating, moisture checks and record keeping", slots: 12 },
        { title: "Outreach", description: "Market and resident engagement", slots: 6 },
      ],
      daysAgo: 55,
      joined: 9,
      progress: 25,
      photos: PHOTOS.compost,
      notices: [{ title: "First compost harvest", body: "The first 180 kg of compost will be distributed to participating households on Saturday." }],
      request: {
        state: "submitted",
        funding: "₹12L",
        proposed: "₹12L",
        timeline: "9 months",
        commission: "6%",
        summary:
          "Two aerobic composting units will process 1.2 tonnes of market waste per week, creating compost for public gardens and a replicable revenue model.",
        impact: "62 tonnes of waste diverted annually, 24 green jobs, compost for 6 public parks.",
        plan: "Site preparation and permits, equipment purchase, steward training, and a 3-month ramp-up with weekly waste audits.",
        team: 18,
        experience: "intermediate",
      },
    },
    {
      owner: "green",
      title: "Urban Forest at EM Bypass",
      description:
        "A 1,200-sapling Miyawaki-style urban forest on a reclaimed dumping ground, with native species, drip irrigation and a school stewardship programme.",
      category: "deforestation",
      location: { address: "Reclaimed plot, EM Bypass", district: "Kolkata", state: "West Bengal", latitude: 22.52, longitude: 88.4 },
      roles: [
        { title: "Plantation Volunteer", description: "Soil prep, planting and mulching", slots: 30 },
        { title: "Nursery", description: "Native sapling propagation", slots: 6 },
      ],
      status: "completed",
      daysAgo: 150,
      joined: 14,
      progress: 100,
      completedDaysAgo: 18,
      summary:
        "1,240 native saplings planted across 0.8 acres with a 92% survival rate after the first monsoon. Twelve schools adopted plots and the site is now maintained by the ward committee.",
      photos: PHOTOS.forest,
      documents: [{ title: "Completion & survival report", url: "https://www.w3.org/WAI/ER/tests/xhtml/testfiles/resources/pdf/dummy.pdf" }],
      notices: [{ title: "Thank you, volunteers", body: "The forest is now handed over to the ward committee. Monthly care days continue on the first Sunday." }],
      request: {
        state: "funded",
        funding: "₹24L",
        approved: "₹24L",
        proposed: "₹24L",
        timeline: "10 months",
        commission: "8%",
        summary:
          "Convert a 0.8-acre dumping ground into a dense native urban forest with drip irrigation and a school stewardship programme.",
        impact: "1,240 trees, 0.8 acres of green cover, 12 school partnerships.",
        plan: "Soil remediation, Miyawaki planting, drip irrigation, and a 12-month survival audit.",
        team: 36,
        experience: "advanced",
        fundedDaysAgo: 120,
      },
    },
    {
      owner: "green",
      title: "Hooghly Riverfront Plastic Drive",
      description:
        "Weekend plastic collection along the Hooghly ghats with segregation at source and a waste-audit dashboard shared with the municipality.",
      category: "pollution",
      location: { address: "Ahiritola–Bagbazar ghats", district: "Kolkata", state: "West Bengal", latitude: 22.595, longitude: 88.362 },
      roles: [
        { title: "Cleanup Volunteer", description: "Ghat and riverbank collection", slots: 24 },
        { title: "Waste Auditor", description: "Weighing, segregation and data entry", slots: 4 },
      ],
      status: "completed",
      daysAgo: 180,
      joined: 11,
      progress: 100,
      completedDaysAgo: 52,
      summary:
        "Eleven weekend drives removed 6.4 tonnes of plastic from four ghats. Segregation data helped the municipality place 18 additional bins and schedule two extra collection runs.",
      photos: PHOTOS.river,
      notices: [{ title: "Audit published", body: "The final waste audit is available in the documents section." }],
      request: {
        state: "funded",
        funding: "₹9L",
        approved: "₹9L",
        proposed: "₹9L",
        timeline: "6 months",
        commission: "6%",
        summary: "A six-month weekend cleanup and waste-audit programme across four Hooghly ghats.",
        impact: "6.4 tonnes of plastic removed, 18 bins installed, 4 ghats covered.",
        plan: "Weekly drives, segregation at source, and a public dashboard of waste collected.",
        team: 28,
        experience: "intermediate",
        fundedDaysAgo: 165,
      },
    },
    {
      owner: "green",
      title: "School Green Clubs – Howrah",
      description:
        "Training teachers and student leaders in 12 schools to run waste-segregation and kitchen-garden clubs, with monthly inter-school challenges.",
      category: "other",
      location: { address: "12 partner schools", district: "Howrah", state: "West Bengal", latitude: 22.59, longitude: 88.31 },
      roles: [
        { title: "Club Mentor", description: "Weekly school visits and activity support", slots: 12 },
        { title: "Curriculum Volunteer", description: "Build activity sheets and challenge kits", slots: 4 },
      ],
      daysAgo: 30,
      joined: 6,
      progress: 15,
      photos: PHOTOS.school,
      notices: [{ title: "Teacher orientation", body: "Orientation for 12 school coordinators is on Friday at 3 PM." }],
      request: {
        state: "submitted",
        funding: "₹6.5L",
        proposed: "₹6.5L",
        timeline: "8 months",
        commission: "5%",
        summary:
          "Seed 12 student-run green clubs with segregation infrastructure, kitchen gardens and a monthly challenge framework.",
        impact: "2,400 students, 12 schools, 8 tonnes of waste segregated annually.",
        plan: "Teacher orientation, club kits, monthly challenges and an end-of-year showcase.",
        team: 16,
        experience: "beginner",
      },
    },
    {
      owner: "prakriti",
      title: "Canning Mangrove Nursery",
      description:
        "A 20,000-sapling mangrove nursery at Canning that supplies restoration sites across the Indian Sundarbans, with seed collection and training for local growers.",
      category: "deforestation",
      location: { address: "Canning mangrove nursery, Matla river", district: "South 24 Parganas", state: "West Bengal", latitude: 22.31, longitude: 88.66 },
      roles: [
        { title: "Nursery Volunteer", description: "Potting, watering and sapling care", slots: 20 },
        { title: "Seed Collector", description: "Native seed collection with local guides", slots: 8 },
      ],
      daysAgo: 90,
      joined: 10,
      progress: 35,
      photos: PHOTOS.nursery,
      notices: [{ title: "Monsoon potting schedule", body: "Potting shifts run Tuesday to Saturday, 7–11 AM at the Canning nursery." }],
      request: {
        state: "approved",
        funding: "₹15L",
        approved: "₹15L",
        proposed: "₹15L",
        timeline: "14 months",
        commission: "7%",
        summary:
          "Build a 20,000-sapling mangrove nursery at Canning and train 40 community growers to supply restoration sites across four Sundarban blocks.",
        impact: "20,000 saplings, 40 trained growers, 60 hectares of future restoration.",
        plan: "Nursery setup, mother-tree mapping, seed collection with local guides, grower training and a supply agreement with the Sundarban Biosphere Reserve.",
        team: 22,
        experience: "advanced",
        note: "Approved; release linked to the first 5,000 saplings being ready.",
      },
    },
    {
      owner: "prakriti",
      title: "Bird Count at East Kolkata Wetlands",
      description:
        "Citizen-science bird counts across the East Kolkata Wetlands, producing a habitat health index for the state biodiversity board.",
      category: "wildlife",
      location: { address: "Bamanghata, East Kolkata Wetlands", district: "South 24 Parganas", state: "West Bengal", latitude: 22.51, longitude: 88.45 },
      roles: [
        { title: "Bird Surveyor", description: "Point counts and species logging", slots: 16 },
        { title: "Data Volunteer", description: "Clean and visualise survey data", slots: 4 },
      ],
      daysAgo: 110,
      joined: 7,
      progress: 40,
      photos: PHOTOS.birds,
      documents: [{ title: "Winter survey summary", url: "" }],
      request: {
        state: "funded",
        funding: "₹7L",
        approved: "₹7L",
        proposed: "₹7L",
        timeline: "12 months",
        commission: "5%",
        summary: "Four-season bird counts across the East Kolkata Wetlands and a habitat health index shared with the state biodiversity board.",
        impact: "4 wetland blocks, 180 species records, 1 published habitat index.",
        plan: "Train 20 citizen scientists, run quarterly counts, publish open data and a management brief.",
        team: 14,
        experience: "intermediate",
        fundedDaysAgo: 95,
      },
    },
    {
      owner: "neer",
      title: "Adi Ganga Restoration Phase II",
      description:
        "Second phase of the Adi Ganga clean-up: floating booms, bank stabilisation with vetiver, and a water-quality monitoring network through Tollygunge and Kalighat.",
      category: "water",
      location: { address: "Adi Ganga, Tollygunge–Kalighat stretch", district: "Kolkata", state: "West Bengal", latitude: 22.505, longitude: 88.345 },
      roles: [
        { title: "River Volunteer", description: "Boom maintenance and bank planting", slots: 25 },
        { title: "Water Monitor", description: "Weekly sampling at five points", slots: 6 },
      ],
      daysAgo: 140,
      joined: 12,
      progress: 55,
      photos: PHOTOS.chennai,
      notices: [{ title: "Boom installation complete", body: "Three floating booms are now capturing waste before the Tollygunge bridge stretch." }],
      request: {
        state: "funded",
        funding: "₹21L",
        approved: "₹21L",
        proposed: "₹21L",
        timeline: "16 months",
        commission: "8%",
        summary:
          "Scale the Adi Ganga clean-up to a 3.2 km stretch with three booms, vetiver bank stabilisation and a five-point water-quality network.",
        impact: "3.2 km restored, 5 monitoring points, 1,200 volunteers mobilised.",
        plan: "Boom fabrication, bank treatment, volunteer training, weekly sampling and a public dashboard.",
        team: 34,
        experience: "advanced",
        fundedDaysAgo: 120,
      },
    },
    {
      owner: "neer",
      title: "Dakshineswar Ghat & Temple Pond Revival",
      description:
        "Reviving the heritage ghat and temple pond at Dakshineswar through desilting, catchment treatment and community stewardship.",
      category: "water",
      location: { address: "Dakshineswar temple ghat, Hooghly", district: "North 24 Parganas", state: "West Bengal", latitude: 22.655, longitude: 88.357 },
      roles: [
        { title: "Restoration Volunteer", description: "Desilting and bund repair", slots: 20 },
        { title: "Community Liaison", description: "Temple committee and neighbourhood coordination", slots: 4 },
      ],
      status: "completed",
      daysAgo: 220,
      joined: 9,
      progress: 100,
      completedDaysAgo: 75,
      summary:
        "The pond now holds water through the year again. Desilting restored 4.8 million litres of storage, and the temple committee runs monthly maintenance days with 60 households.",
      photos: PHOTOS.temple,
      documents: [{ title: "Pond revival completion report", url: "https://www.w3.org/WAI/ER/tests/xhtml/testfiles/resources/pdf/dummy.pdf" }],
      notices: [{ title: "First full pond in 14 years", body: "Monsoon inflow filled the pond to 80% capacity. Maintenance days continue on the first Sunday." }],
      request: {
        state: "funded",
        funding: "₹11L",
        approved: "₹11L",
        proposed: "₹11L",
        timeline: "9 months",
        commission: "6%",
        summary: "Desilt and restore the heritage ghat and temple pond, recharging the neighbourhood aquifer.",
        impact: "4.8 million litres of storage, 60 households engaged, 1 heritage site revived.",
        plan: "Desilting, bund repair, catchment treatment and a community maintenance fund.",
        team: 21,
        experience: "intermediate",
        fundedDaysAgo: 200,
      },
    },
    {
      owner: "gov",
      title: "Miyawaki Forest — Central Park",
      description:
        "The municipal corporation is converting a 2-acre bare patch in Central Park into a dense native forest with 3,000 saplings and a volunteer care roster.",
      category: "deforestation",
      location: { address: "Central Park, Salt Lake", district: "Kolkata", state: "West Bengal", latitude: 22.58, longitude: 88.41 },
      roles: [
        { title: "Plantation Volunteer", description: "Weekend planting shifts", slots: 30 },
        { title: "Sapling Care", description: "Watering and mulching roster", slots: 12 },
      ],
      daysAgo: 60,
      joined: 9,
      progress: 30,
      photos: PHOTOS.park,
      notices: [{ title: "Planting weekend", body: "300 saplings go in this Saturday. Registration closes Friday noon." }],
    },
    {
      owner: "gov",
      title: "Hooghly Ghat Cleanliness Drive",
      description:
        "A 12-week drive across six Hooghly ghats — waste collection, idol-immersion site cleanup, and public bins with segregation signage.",
      category: "water",
      location: { address: "Ahiritola–Bagbazar ghats", district: "Kolkata", state: "West Bengal", latitude: 22.595, longitude: 88.362 },
      roles: [
        { title: "Cleanup Volunteer", description: "Ghat and riverbank cleanup", slots: 40 },
        { title: "Logistics", description: "Bags, gloves, transport and refreshments", slots: 6 },
      ],
      daysAgo: 45,
      joined: 11,
      progress: 70,
      photos: PHOTOS.delhi,
      documents: [{ title: "Weekly waste log", url: "" }],
      notices: [{ title: "Week 7 update", body: "4.1 tonnes collected so far. Two more ghats to go." }],
    },
    {
      owner: "gov",
      title: "Plastic-Free Market Campaign",
      description:
        "Working with 40 market associations across Gariahat and Hatibagan to replace single-use plastic bags with cloth bags and set up returnable crate systems.",
      category: "waste",
      location: { address: "Gariahat market", district: "Kolkata", state: "West Bengal", latitude: 22.518, longitude: 88.366 },
      roles: [
        { title: "Market Volunteer", description: "Vendor outreach and bag distribution", slots: 20 },
      ],
      status: "completed",
      daysAgo: 130,
      joined: 7,
      progress: 100,
      completedDaysAgo: 22,
      summary:
        "Forty market associations switched to cloth bags and returnable crates. A follow-up audit found a 68% drop in single-use plastic bags across the market.",
      photos: PHOTOS.market,
      notices: [{ title: "Campaign closed", body: "Final audit and the reusable-crate playbook are published." }],
    },
  ];

  const createdProjects: any[] = [];
  for (const seed of projectSeeds) {
    const owner = ownerIdentity(seed.owner);
    const createdAt = daysAgo(seed.daysAgo);
    const status = seed.status || "open";

    const project = await Project.create({
      title: seed.title,
      description: seed.description,
      category: seed.category,
      ngo: owner,
      source: seed.owner === "gov" ? "government" : "ngo",
      location: seed.location,
      startsAt: daysAgo(seed.daysAgo - 5),
      endsAt: seed.completedDaysAgo ? daysAgo(seed.completedDaysAgo) : daysAgo(-30),
      roles: seed.roles,
      status,
      referralId: "ref1234",
      referralVerifiedAt: createdAt,
      issueIds: [],
    });

    // Backdate so cards read like a real programme history.
    await Project.collection.updateOne(
      { _id: project._id },
      { $set: { createdAt, updatedAt: seed.completedDaysAgo ? daysAgo(seed.completedDaysAgo) : daysAgo(Math.max(1, seed.daysAgo - 20)) } }
    );

    // AI validation and report. Seeded with the deterministic reviewer so the
    // demo has a complete, project-specific report for every card immediately.
    const validation = heuristicProjectValidation({
      id: String(project._id),
      title: seed.title,
      description: seed.description,
      category: seed.category,
      source: seed.owner === "gov" ? "government" : "ngo",
      organization: owner.name,
      location: seed.location,
      roles: seed.roles.map((role) => ({ title: role.title, slots: role.slots })),
      status,
      startsAt: daysAgo(seed.daysAgo - 5),
      endsAt: seed.completedDaysAgo ? daysAgo(seed.completedDaysAgo) : daysAgo(-30),
      progress: seed.progress,
      linkedIssues: 0,
      referralVerified: true,
      funding: seed.request
        ? {
            amount: seed.request.funding,
            proposed: seed.request.proposed,
            timeline: seed.request.timeline,
            commission: seed.request.commission,
            summary: seed.request.summary,
            impact: seed.request.impact,
            plan: seed.request.plan,
            team: seed.request.team,
            experience: seed.request.experience,
            state: seed.request.state,
          }
        : undefined,
      generatedAt: daysAgo(Math.max(1, seed.daysAgo - 3)),
    });
    await Project.collection.updateOne(
      { _id: project._id },
      { $set: { aiValidation: validation } }
    );

    // ---- memberships ----
    const eligibleUsers = community.filter((u) => u._id.toString() !== demoUser._id.toString());
    const chosen: any[] = [demoUser];
    const pool = [...eligibleUsers];
    while (chosen.length < Math.min(seed.joined, community.length)) {
      const next = pool.shift();
      if (!next) break;
      chosen.push(next);
    }
    // If the seed asks for more joins than we have users, cycle through.
    let cycle = 0;
    while (chosen.length < seed.joined) {
      chosen.push(eligibleUsers[cycle % eligibleUsers.length]);
      cycle++;
    }

    const memberDocs: any[] = [];
    const seen = new Set<string>();
    for (let i = 0; i < chosen.length; i++) {
      const user = chosen[i];
      const uid = String(user._id);
      if (seen.has(uid)) continue;
      seen.add(uid);
      const role = project.roles[i % project.roles.length];
      const joinedAt = new Date(
        Math.min(
          Date.now() - DAY,
          createdAt.getTime() + Math.floor(rand() * Math.max(1, Date.now() - createdAt.getTime() - 2 * DAY))
        )
      );
      const member = await ProjectMember.create({
        projectId: String(project._id),
        roleId: String(role._id),
        user: { id: uid, name: user.name, email: user.email },
        status: "joined",
        joinedAt,
      });
      memberDocs.push({ member, user });
    }

    // ---- workspace overlay ----
    const completedAt = seed.completedDaysAgo ? daysAgo(seed.completedDaysAgo) : null;
    const workspace = await ManagedProject.create({
      key: `volunteer-${String(project._id)}`,
      ngoId: owner.id,
      kind: "volunteer",
      refId: String(project._id),
      progress: seed.progress,
      completedAt,
      completedSummary: seed.summary || "",
      media: seed.photos.map((url, i) => ({
        kind: "image",
        url,
        name: `${seed.title} — photo ${i + 1}`,
        uploadedAt: daysAgo(Math.max(1, (seed.completedDaysAgo || 12) - i * 3)),
      })),
      documents: (seed.documents || []).map((d) => ({ ...d, uploadedAt: daysAgo(10) })),
      notices: (seed.notices || []).map((n, i) => ({ ...n, createdAt: daysAgo(6 + i * 4) })),
      removedUserIds: [],
    });

    // ---- attendance (live + completed) ----
    const attendanceDays = completedAt ? 5 : seed.progress >= 40 ? 3 : 0;
    for (let d = attendanceDays; d >= 1; d--) {
      const date = new Date(Date.now() - d * 6 * DAY);
      const records = memberDocs.map(({ user }, i) => ({
        userId: String(user._id),
        name: user.name,
        roleId: String(project.roles[i % project.roles.length]._id),
        present: rand() > 0.18,
        xpAwarded: true,
      }));
      await ManagedAttendance.create({
        key: workspace.key,
        date: date.toISOString().slice(0, 10),
        markedBy: owner.id,
        records,
      });
    }

    createdProjects.push({
      project,
      seed,
      owner,
      memberDocs,
      workspace,
      completedAt,
    });
  }

  // ---------------------------------------------------------------- funding requests
  let requestCount = 0;
  for (const row of createdProjects) {
    const cfg = row.seed.request;
    if (!cfg) continue;

    const createdAt = daysAgo(row.seed.daysAgo);
    const submittedAt = daysAgo(Math.max(6, row.seed.daysAgo - 18));
    // Keep the audit trail in order: submitted -> approved -> paid.
    const fundedAgo =
      cfg.state === "funded"
        ? Math.min(cfg.fundedDaysAgo ?? 20, Math.max(2, row.seed.daysAgo - 25))
        : null;
    const fundedAt = fundedAgo != null ? daysAgo(fundedAgo) : undefined;
    const approvedAt =
      cfg.state === "submitted"
        ? undefined
        : cfg.state === "funded" && fundedAt
          ? new Date(fundedAt.getTime() - 6 * DAY)
          : new Date(submittedAt.getTime() + 5 * DAY);

    const request = await NGOLocalInitiative.create({
      projectId: String(row.project._id),
      projectTitle: row.project.title,
      projectLocation: [
        row.project.location?.address,
        row.project.location?.district,
        row.project.location?.state,
      ]
        .filter(Boolean)
        .join(", "),
      volunteerCount: row.memberDocs.length,
      volunteers: row.memberDocs.map(({ user, member }: any, i: number) => ({
        id: String(user._id),
        name: user.name,
        email: user.email,
        roleTitle: String(row.project.roles[i % row.project.roles.length].title),
        joinedAt: member.joinedAt,
      })),
      title: row.project.title,
      description: row.project.description,
      location: row.project.location?.address || "Not specified",
      projectFunding: cfg.proposed,
      timeline: cfg.timeline,
      ngoId: row.owner.id,
      ngoName: row.owner.name,
      ngoEmail: row.owner.email,
      ngoCommission: cfg.commission,
      upiId:
        row.owner.email === "ngo@ecosphere.dev"
          ? "sabujbangla@upi"
          : row.owner.email === "prakriti@ecosphere.dev"
            ? "prakritiraksha@upi"
            : "neersathi@upi",
      department: "Environment & Climate Change",
      proposalSummary: cfg.summary,
      expectedImpact: cfg.impact,
      implementationPlan: cfg.plan,
      expectedStartDate: "Within 30 days of release",
      teamSize: String(cfg.team),
      experienceLevel: cfg.experience,
      additionalNotes: cfg.note || "",
      categories: [row.project.category],
      sdgGoals: ["SDG 6", "SDG 13", "SDG 15"],
      keyMetrics: {
        volunteers: String(row.memberDocs.length),
        beneficiaries: String(400 + row.memberDocs.length * 47),
        areaImpact: row.project.category === "water" ? "2.4 km of waterfront" : "18 acres",
        carbonReduction: `${(row.memberDocs.length * 4).toFixed(1)} t CO₂ / year`,
      },
      status: cfg.state,
      approvedFunding: cfg.approved || (cfg.state === "funded" ? cfg.funding : ""),
      approvedNote: cfg.note || "",
      approvedByGov:
        cfg.state === "submitted"
          ? { id: "", name: "" }
          : { id: String(gov._id), name: gov.name },
      approvedAt,
      paymentStatus: cfg.state === "funded" ? "completed" : "pending",
      paymentRef: cfg.state === "funded" ? `pay_${Math.random().toString(36).slice(2, 12)}` : "",
      fundedAt,
      ngoSeenPaymentAt: cfg.state === "funded" ? (cfg.unseen ? null : fundedAt) : null,
      submittedAt,
    });

    await NGOLocalInitiative.collection.updateOne(
      { _id: request._id },
      { $set: { createdAt, updatedAt: fundedAt || approvedAt || submittedAt } }
    );
    requestCount += 1;
  }

  // ---------------------------------------------------------------- issues
  const reporterPool = community;
  const issueSeeds: any[] = [
    {
      reporter: 3,
      title: "Garbage burning behind Salt Lake market",
      description:
        "A pile of mixed waste near the fish market is being burned every evening around 7 PM. The smoke drifts into two residential blocks and there is a strong plastic smell.",
      category: "waste",
      severity: 8,
      location: { address: "BD Market, Sector 1, Salt Lake", district: "Kolkata", state: "West Bengal", latitude: 22.5867, longitude: 88.4171 },
      status: "in_progress",
      daysAgo: 12,
      ngo: "green",
      confirmations: 7,
      media: PHOTOS.issueWaste,
      ai: { confidence: 0.94, impactType: "waste", feedback: "Burning mixed waste releases dioxins and fine particulate matter. Escalated for a same-day inspection.", severity: 8 },
      updates: [
        { author: "green", type: "adoption", body: "Sabuj Bangla Foundation adopted the site and scheduled a first clean-up with the market committee." },
        { author: "gov", type: "status_change", body: "Municipal solid waste team inspected the site and issued a notice to the market association.", toStatus: "in_progress" },
        { author: "user", type: "comment", body: "The burning has stopped for three evenings. Please keep the inspection going." },
      ],
    },
    {
      reporter: 6,
      title: "Foam layer on Rabindra Sarobar lake",
      description:
        "A thick white foam has been forming near the Southern Avenue gate for the last four mornings. It smells of detergent and is drifting toward the rowing club.",
      category: "water",
      severity: 7,
      location: { address: "Rabindra Sarobar, Southern Avenue", district: "Kolkata", state: "West Bengal", latitude: 22.5086, longitude: 88.3649 },
      status: "assigned",
      daysAgo: 8,
      ngo: "green",
      confirmations: 11,
      media: PHOTOS.issueWater,
      ai: { confidence: 0.89, impactType: "water", feedback: "Foam in a closed lake usually points to surfactant discharge. Sampling is recommended before any cleanup.", severity: 7 },
      updates: [
        { author: "green", type: "adoption", body: "Adopted. We are sampling upstream drains and coordinating with the lake maintenance committee." },
      ],
    },
    {
      reporter: 4,
      title: "Illegal tree felling near Chintamani Kar Bird Sanctuary",
      description:
        "At least six mature trees have been cut in the last two nights along the boundary road of the sanctuary. Fresh stumps are visible and a tempo was seen leaving with logs.",
      category: "deforestation",
      severity: 9,
      location: { address: "Chintamani Kar Bird Sanctuary, Narendrapur", district: "South 24 Parganas", state: "West Bengal", latitude: 22.44, longitude: 88.43 },
      status: "triaged",
      daysAgo: 5,
      ngo: null,
      confirmations: 16,
      media: PHOTOS.issueTrees,
      ai: { confidence: 0.97, impactType: "deforestation", feedback: "High-severity tree loss with fresh evidence. Recommend immediate forest cell inspection and a stop-work order.", severity: 9 },
      updates: [
        { author: "gov", type: "status_change", body: "Routed to the forest cell and the local ward office for a joint inspection.", toStatus: "triaged" },
      ],
    },
    {
      reporter: 7,
      title: "Sewage discharge into Adi Ganga",
      description:
        "Untreated grey water is flowing from a broken municipal line directly into the Adi Ganga near the Tollygunge bridge. The smell has worsened over the past week.",
      category: "water",
      severity: 8,
      location: { address: "Tollygunge bridge, Adi Ganga", district: "Kolkata", state: "West Bengal", latitude: 22.505, longitude: 88.345 },
      status: "in_progress",
      daysAgo: 22,
      ngo: "neer",
      confirmations: 9,
      media: PHOTOS.issueWater,
      ai: { confidence: 0.92, impactType: "water", feedback: "Visible sewage discharge with a strong odour. Public-health risk; escalate to the sanitation department.", severity: 8 },
      updates: [
        { author: "neer", type: "adoption", body: "Neer Sathi Foundation adopted the stretch and installed a temporary silt trap before the bridge." },
        { author: "gov", type: "status_change", body: "Sanitation department has scheduled a line repair this week.", toStatus: "in_progress" },
      ],
    },
    {
      reporter: 2,
      title: "Construction dust near New Town",
      description:
        "A large construction site is running without dust screens. Fine dust covers parked cars and the playground of the adjacent school every afternoon.",
      category: "air",
      severity: 6,
      location: { address: "Action Area II, New Town", district: "North 24 Parganas", state: "West Bengal", latitude: 22.58, longitude: 88.46 },
      status: "verified",
      daysAgo: 3,
      ngo: null,
      confirmations: 5,
      media: PHOTOS.issueAir,
      ai: { confidence: 0.83, impactType: "air", feedback: "Construction dust is a plausible source. Community confirmation reached the verification threshold.", severity: 6 },
      updates: [
        { author: "user", type: "comment", body: "The school has asked parents to keep children indoors during the afternoon sports period." },
      ],
    },
    {
      reporter: 5,
      title: "Plastic waste along Babughat–Prinsep Ghat",
      description:
        "A fresh tide line of plastic bottles and wrappers has washed up along the Hooghly riverfront between Babughat and Prinsep Ghat after the weekend.",
      category: "waste",
      severity: 5,
      location: { address: "Babughat–Prinsep Ghat riverfront", district: "Kolkata", state: "West Bengal", latitude: 22.555, longitude: 88.335 },
      status: "resolved",
      daysAgo: 30,
      ngo: "neer",
      confirmations: 14,
      media: PHOTOS.issueWaste,
      ai: { confidence: 0.88, impactType: "waste", feedback: "Seasonal plastic accumulation. A coordinated clean-up is appropriate.", severity: 5 },
      updates: [
        { author: "neer", type: "adoption", body: "Adopted. A 120-volunteer clean-up is planned for Sunday morning." },
        { author: "neer", type: "resolution", body: "Clean-up completed: 1.8 tonnes removed, segregated and sent to the recycling partner. Before/after photos uploaded.", toStatus: "resolved" },
      ],
    },
    {
      reporter: 1,
      title: "Dead fish in Subhas Sarobar",
      description:
        "Several dozen dead fish are floating near the western bank. The water looks green and there is a strong algal smell early in the morning.",
      category: "water",
      severity: 7,
      location: { address: "Subhas Sarobar, Beliaghata", district: "Kolkata", state: "West Bengal", latitude: 22.565, longitude: 88.39 },
      status: "reported",
      daysAgo: 1,
      ngo: null,
      confirmations: 2,
      media: PHOTOS.issueWater,
      ai: { confidence: 0.76, impactType: "water", feedback: "Possible algal bloom or oxygen crash. Water-quality sampling is needed to confirm.", severity: 7 },
      updates: [],
    },
    {
      reporter: 8,
      title: "Illegal dumping near East Kolkata Wetlands",
      description:
        "Construction debris and household waste are being dumped on the wetland edge behind Bamanghata. The pile has doubled in size this week.",
      category: "waste",
      severity: 6,
      location: { address: "Bamanghata, East Kolkata Wetlands", district: "South 24 Parganas", state: "West Bengal", latitude: 22.52, longitude: 88.45 },
      status: "triaged",
      daysAgo: 6,
      ngo: null,
      confirmations: 8,
      media: PHOTOS.issueWaste,
      ai: { confidence: 0.87, impactType: "waste", feedback: "Dumping on a floodplain blocks drainage and pollutes the river. Route to the floodplain authority.", severity: 6 },
      updates: [
        { author: "gov", type: "status_change", body: "Routed to the East Kolkata Wetlands Management Authority for clearance and fencing.", toStatus: "triaged" },
      ],
    },
    {
      reporter: 9,
      title: "Open burning of e-waste in Tangra",
      description:
        "Cable insulation and circuit boards are being burned in the open behind the scrap market. The smoke is visible from the main road every evening.",
      category: "pollution",
      severity: 8,
      location: { address: "Tangra scrap market", district: "Kolkata", state: "West Bengal", latitude: 22.555, longitude: 88.385 },
      status: "assigned",
      daysAgo: 9,
      ngo: "green",
      confirmations: 10,
      media: PHOTOS.issueWaste,
      ai: { confidence: 0.95, impactType: "air", feedback: "Open e-waste burning releases heavy metals and dioxins. Urgent inspection recommended.", severity: 9 },
      updates: [
        { author: "green", type: "adoption", body: "Sabuj Bangla Foundation adopted the site jointly with a local toxics watchdog; air sampling begins this week." },
      ],
    },
    {
      reporter: 4,
      title: "Encroachment on Hooghly floodplain",
      description:
        "A boundary wall and storage sheds have come up inside the notified floodplain at Budge Budge. Fresh earthwork started last weekend.",
      category: "encroachment",
      severity: 7,
      location: { address: "Budge Budge, Hooghly floodplain", district: "South 24 Parganas", state: "West Bengal", latitude: 22.48, longitude: 88.18 },
      status: "verified",
      daysAgo: 4,
      ngo: null,
      confirmations: 6,
      media: PHOTOS.issueTrees,
      ai: { confidence: 0.81, impactType: "encroachment", feedback: "Construction inside a notified green belt needs a land-record check and site inspection.", severity: 7 },
      updates: [],
    },
  ];

  for (const seed of issueSeeds) {
    const reporter = reporterPool[seed.reporter % reporterPool.length];
    const created = daysAgo(seed.daysAgo);
    const ngoOwner = seed.ngo ? owners[seed.ngo] : null;
    const confirmations = Array.from({ length: seed.confirmations }).map((_, i) => {
      const person = reporterPool[(seed.reporter + i + 1) % reporterPool.length];
      return {
        userId: String(person._id),
        name: person.name,
        type: i % 4 === 3 ? "still_happening" : "confirm",
        createdAt: daysAgo(Math.max(0, seed.daysAgo - 1 - i * 0.13)),
      };
    });

    const issue = await Issue.create({
      reporter: {
        id: String(reporter._id),
        name: reporter.name,
        role: "user",
      },
      title: seed.title,
      description: seed.description,
      category: seed.category,
      severity: seed.severity,
      location: seed.location,
      media: seed.media.map((url: string) => ({
        dataUrl: url,
        mimeType: "image/jpeg",
        size: 240000,
      })),
      mediaCount: seed.media.length,
      status: seed.status,
      aiValidation: {
        isValid: true,
        severity: seed.ai.severity,
        confidence: seed.ai.confidence,
        impactType: seed.ai.impactType,
        impactDescription: seed.description.slice(0, 140),
        shouldEscalate: seed.severity >= 8,
        feedback: seed.ai.feedback,
        suggestions: [
          "Attach one wide photo and one close-up of the evidence.",
          "Confirm the nearest landmark so field teams can find the site.",
        ],
        model: "gpt-4o-mini",
        validatedAt: created,
      },
      confirmations,
      confirmCount: confirmations.filter((c) => c.type === "confirm").length,
      stillHappeningCount: confirmations.filter((c) => c.type === "still_happening").length,
      fixedCount: 0,
      assignedNgo: ngoOwner
        ? {
            id: String(ngoOwner._id),
            name: ngoOwner.organizationName || ngoOwner.name,
            email: ngoOwner.email,
          }
        : undefined,
      assignedDepartment:
        seed.status === "triaged" || seed.status === "in_progress" || seed.status === "resolved"
          ? "Environment & Climate Change"
          : undefined,
      assignedOfficial:
        seed.status === "triaged" || seed.status === "in_progress" || seed.status === "resolved"
          ? { id: String(gov._id), name: gov.name }
          : undefined,
      escalated: seed.severity >= 9,
      acknowledgedAt:
        ["triaged", "assigned", "in_progress", "resolved"].includes(seed.status)
          ? daysAgo(Math.max(0, seed.daysAgo - 2))
          : undefined,
      resolvedAt: seed.status === "resolved" ? daysAgo(Math.max(0, seed.daysAgo - 7)) : undefined,
    });

    await Issue.collection.updateOne(
      { _id: issue._id },
      { $set: { createdAt: created, updatedAt: daysAgo(Math.max(0, seed.daysAgo - 2)) } }
    );

    for (let i = 0; i < seed.updates.length; i++) {
      const u = seed.updates[i];
      const author =
        u.author === "gov" ? gov : u.author === "user" ? reporter : owners[u.author];
      const update = await IssueUpdate.create({
        issueId: issue._id,
        author: {
          id: String(author._id),
          name: author.role === "government" ? author.name : author.organizationName || author.name,
          role: author.role,
        },
        type: u.type,
        body: u.body,
        toStatus: u.toStatus,
      });
      const at = new Date(created.getTime() + (i + 1) * 1.4 * DAY);
      await IssueUpdate.collection.updateOne(
        { _id: update._id },
        { $set: { createdAt: at, updatedAt: at } }
      );
    }
  }

  // ---------------------------------------------------------------- summary
  const counts = {
    users: demoEmails.length,
    projects: createdProjects.length,
    memberships: createdProjects.reduce((s, r) => s + r.memberDocs.length, 0),
    fundingRequests: requestCount,
    issues: issueSeeds.length,
  };

  console.log(`
✅ Demo data ready in "${dbName}"

   Community members   ${counts.users - 4}
   Projects            ${counts.projects}  (NGO + government)
   Volunteer signups   ${counts.memberships}
   Funding requests    ${counts.fundingRequests}
   Public issues       ${counts.issues}

🔑 Demo logins — password: ${DEMO_PASSWORD}
   Government   gov@ecosphere.dev       (Dr. Anirban Chatterjee)
   NGO          ngo@ecosphere.dev       (Sabuj Bangla Foundation)
   NGO          prakriti@ecosphere.dev  (Prakriti Raksha Trust)
   NGO          neer@ecosphere.dev      (Neer Sathi Foundation)
   Community    user@ecosphere.dev      (Arnab Mukherjee — 7,840 XP)

   Tip: open /login and use any of the accounts above.
`);

  await mongoose.disconnect();
}

main().catch(async (err) => {
  console.error("\n❌ Seed failed:", err);
  try {
    const mongoose = (await import("mongoose")).default;
    await mongoose.disconnect();
  } catch {
    // ignore
  }
  process.exit(1);
});
