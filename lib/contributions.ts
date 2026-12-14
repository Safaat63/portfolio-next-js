export const scopeLabels = {
  "": "Unspecified",
  full: "Full contribution",
  partial: "Partial contribution",
} as const;

export type WorkScope = keyof typeof scopeLabels;

export const categoryGroups = {
  "Web & software development": {
    frontend: "Frontend",
    backend: "Backend",
    fullstack: "Full-stack development",
    web: "Web development",
    software: "Software engineering",
    desktop: "Desktop applications",
    api: "API development & integration",
    architecture: "Software architecture",
    cms: "CMS development",
    wordpress: "WordPress development",
    ecommerce: "E-commerce development",
    lowcode: "Low-code & no-code development",
    blockchain: "Blockchain development",
    maintenance: "Software maintenance & bug fixes",
    performance: "Performance optimization",
  },
  "Mobile, games & immersive media": {
    android: "Android development",
    ios: "iOS development",
    crossplatform: "Cross-platform mobile development",
    games: "Game development",
    xr: "AR & VR development",
  },
  "Design & user experience": {
    uiux: "UI/UX design",
    ui: "User interface design",
    research: "UX research",
    webdesign: "Web design",
    designSystems: "Design systems",
    graphics: "Graphic design & branding",
    motion: "Motion design & animation",
    modeling: "3D modeling & visualization",
    accessibility: "Digital accessibility",
  },
  "Cloud, infrastructure & operations": {
    cloud: "Cloud engineering",
    cloudArchitecture: "Cloud architecture",
    devops: "DevOps",
    cicd: "CI/CD & deployment",
    platform: "Platform engineering",
    sre: "Site reliability engineering",
    systems: "System administration",
    network: "Network engineering",
    virtualization: "Virtualization & containerization",
    hosting: "Hosting, domains & DNS",
    monitoring: "Monitoring & observability",
    recovery: "Backup & disaster recovery",
    datacenter: "Data center operations",
  },
  "Data, databases & AI": {
    database: "Database design & administration",
    dataEngineering: "Data engineering",
    analytics: "Data analysis",
    visualization: "Data visualization",
    bi: "Business intelligence",
    science: "Data science",
    ai: "Artificial intelligence",
    ml: "Machine learning",
    generative: "Generative AI & LLM applications",
    nlp: "Natural language processing",
    vision: "Computer vision",
    mlops: "MLOps",
    governance: "Data governance",
    gis: "Geographic information systems",
  },
  "Cybersecurity & privacy": {
    security: "Cybersecurity",
    appsec: "Application security",
    cloudSecurity: "Cloud security",
    networkSecurity: "Network security",
    iam: "Identity & access management",
    incident: "Security operations & incident response",
    privacy: "Privacy & data protection",
    compliance: "IT audit, risk & compliance",
  },
  "Testing & quality": {
    qa: "Quality assurance",
    manualTesting: "Manual testing",
    automatedTesting: "Test automation",
    loadTesting: "Performance testing",
    usability: "Usability testing",
  },
  "Hardware & connected systems": {
    hardware: "Computer hardware",
    embedded: "Embedded systems & firmware",
    iot: "Internet of Things",
    robotics: "Robotics",
    industrial: "Industrial automation",
    telecom: "Telecommunications",
  },
  "Business systems & automation": {
    erp: "Enterprise resource planning",
    crm: "Customer relationship management",
    integration: "Systems integration",
    automation: "Workflow automation",
    rpa: "Robotic process automation",
    migration: "Systems & data migration",
    payments: "Payment integration",
  },
  "Support & IT services": {
    support: "Technical support & help desk",
    desktopSupport: "Desktop & endpoint support",
    itsm: "IT service management",
    consulting: "IT consulting",
    training: "Technical training",
    documentation: "Technical writing & documentation",
  },
  "Product & delivery": {
    product: "Product management",
    project: "IT project management",
    analysis: "Business analysis",
    scrum: "Agile delivery & Scrum",
    lead: "Technical leadership",
    solutions: "Solutions architecture",
  },
  "Search & digital marketing": {
    seo: "Search engine optimization",
    technicalSeo: "Technical SEO",
    webAnalytics: "Web analytics",
    marketing: "Digital marketing",
    advertising: "Digital advertising",
    content: "Content management",
    social: "Social media management",
  },
} as const;

type Groups = typeof categoryGroups;
type Preset = { [G in keyof Groups]: keyof Groups[G] }[keyof Groups];
export type WorkCategory = "" | Preset | `custom:${string}`;

const labels = new Map<string, string>(
  Object.values(categoryGroups).flatMap(group => Object.entries(group))
);

export function isWorkCategory(value: unknown): value is WorkCategory {
  if (typeof value !== "string") return false;
  return value === "" || labels.has(value) || (value.startsWith("custom:") &&
    value.length <= 87 && value.slice(7).trim().length > 0 && !/[\r\n]/.test(value));
}

// Older projects and drafts stored either a category or a scope in workScope.
export function projectClassification(category: unknown, scope: unknown) {
  const workCategory = isWorkCategory(category) && category ? category : isWorkCategory(scope) ? scope : "";
  const workScope: WorkScope = scope === "full" || scope === "partial" ? scope : "";
  return { workCategory, workScope };
}

export function contributionLabel({ workCategory, workScope }: { workCategory: WorkCategory; workScope: WorkScope }) {
  const category = labels.get(workCategory) ?? workCategory.slice(7).trim();
  return [category, workScope && scopeLabels[workScope]].filter(Boolean).join(" · ");
}
