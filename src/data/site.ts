export const siteConfig = {
  brand: "ALEX MERCER",
  brandSuffix: ".DEV",
  title: "alexmercer.dev",
  role: "Systems & Product Engineer",
  location: "San Francisco, CA",
  availability: "Available for select engineering work",
  description:
    "Portfolio of Alex Mercer: systems engineering, developer tooling, distributed storage, and minimal web interfaces.",
  heroEyebrow: "SYSTEMS & PRODUCT ENGINEERING / SAN FRANCISCO",
  heroHeadline: "Building fast, legible software systems.",
  heroSubcopy:
    "I design and ship distributed backends, developer tools, and monochrome web interfaces that stay fast under load and easy to reason about.",
  nav: [
    { href: "/projects/", label: "Work", key: "W" },
    { href: "/about/", label: "About", key: "A" },
  ],
  tickerItems: [
    ["FOCUS", "DISTRIBUTED SYSTEMS"],
    ["STACK", "GO / RUST / TYPESCRIPT"],
    ["STATUS", "OPEN TO COLLABORATION"],
    ["LOCATION", "SAN FRANCISCO"],
    ["METHOD", "MEASURE FIRST"],
  ],
  capabilities: [
    {
      ref: "01",
      title: "Backend & Storage",
      detail:
        "Consensus protocols, log-structured storage engines, and low-latency RPC services in Go and Rust.",
    },
    {
      ref: "02",
      title: "Developer Tooling",
      detail:
        "Fast CLIs, static analyzers, local-first search indexes, and deterministic build pipelines.",
    },
    {
      ref: "03",
      title: "Interface Architecture",
      detail:
        "Keyboard-first web applications, token-driven design systems, and accessible data-dense views.",
    },
  ],
  experience: [
    {
      period: "2024 - PRESENT",
      role: "Senior Systems Engineer",
      company: "Northstar Compute",
      summary: "Led storage engine replication and cluster observability tooling.",
    },
    {
      period: "2022 - 2024",
      role: "Software Engineer",
      company: "Vektor Labs",
      summary: "Built real-time telemetry ingestion and TypeScript SDKs.",
    },
    {
      period: "2020 - 2022",
      role: "Backend Engineer",
      company: "Gridline Systems",
      summary: "Maintained high-throughput API gateways and internal deployment CLIs.",
    },
  ],
  socials: [
    { label: "GitHub", href: "https://github.com/example" },
    { label: "LinkedIn", href: "https://linkedin.com/in/example" },
    { label: "X", href: "https://x.com/example" },
    { label: "Email", href: "mailto:hello@example.dev" },
  ],
} as const;
