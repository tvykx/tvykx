import fs from "node:fs";
import path from "node:path";

const config = JSON.parse(fs.readFileSync(path.resolve("profile/config.json"), "utf8"));
const token = process.env.GITHUB_TOKEN;

if (!token) {
  console.log("No GITHUB_TOKEN found. Skipping live fetch (render.mjs will use sample data).");
  process.exit(0);
}

const query = `
query($login: String!) {
  user(login: $login) {
    followers { totalCount }
    repositories(first: 100, ownerAffiliations: OWNER, isFork: false, orderBy: {field: UPDATED_AT, direction: DESC}) {
      totalCount
      nodes {
        stargazerCount
        languages(first: 10, orderBy: {field: SIZE, direction: DESC}) {
          edges {
            size
            node { name color }
          }
        }
      }
    }
    contributionsCollection {
      totalCommitContributions
      totalPullRequestContributions
      totalIssueContributions
      restrictedContributionsCount
      contributionCalendar {
        totalContributions
        weeks {
          contributionDays {
            date
            contributionCount
            contributionLevel
          }
        }
      }
    }
  }
}
`;

const res = await fetch("https://api.github.com/graphql", {
  method: "POST",
  headers: {
    Authorization: `Bearer ${token}`,
    "Content-Type": "application/json",
    "User-Agent": "no001coder-profile-fetcher",
  },
  body: JSON.stringify({ query, variables: { login: config.username } }),
});

if (!res.ok) {
  console.error(`GitHub GraphQL error: ${res.status} ${res.statusText}`);
  process.exit(1);
}

const json = await res.json();
if (json.errors) {
  console.error("GraphQL errors:", JSON.stringify(json.errors, null, 2));
  process.exit(1);
}

const u = json.data.user;
const repos = u.repositories.nodes;
const stars = repos.reduce((acc, r) => acc + r.stargazerCount, 0);

const langMap = new Map();
for (const r of repos) {
  for (const edge of r.languages.edges) {
    const prev = langMap.get(edge.node.name) || { name: edge.node.name, color: edge.node.color || "#2563EB", size: 0 };
    prev.size += edge.size;
    langMap.set(edge.node.name, prev);
  }
}

const languages = [...langMap.values()].sort((a, b) => b.size - a.size).slice(0, 6);
const days = u.contributionsCollection.contributionCalendar.weeks.flatMap((w) => w.contributionDays);

const output = {
  fetchedAt: new Date().toISOString(),
  isSample: false,
  stats: {
    commits: u.contributionsCollection.totalCommitContributions + u.contributionsCollection.restrictedContributionsCount,
    prs: u.contributionsCollection.totalPullRequestContributions,
    issues: u.contributionsCollection.totalIssueContributions,
    stars,
    repos: u.repositories.totalCount,
    followers: u.followers.totalCount,
  },
  languages,
  calendar: {
    totalContributions: u.contributionsCollection.contributionCalendar.totalContributions,
    days,
  },
};

fs.mkdirSync(path.resolve("profile/data"), { recursive: true });
fs.writeFileSync(path.resolve("profile/data/github.json"), JSON.stringify(output, null, 2));
console.log(`Fetched live GitHub data for ${config.username}: ${output.calendar.totalContributions} contributions.`);
