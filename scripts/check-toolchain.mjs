// Runs as `preinstall`: stop npm/yarn/bun before they touch node_modules,
// warn (but continue) on a Node major other than the team's (see TOOLS.md).
const agent = process.env.npm_config_user_agent ?? "";
if (!agent.startsWith("pnpm/")) {
  const tool = agent.split("/")[0] || "this package manager";
  console.error(`
  ✖ This repo uses pnpm, not ${tool}.

    source ~/.nvm/nvm.sh && nvm use   # Node 22 (see .nvmrc)
    pnpm install

  Details: TOOLS.md
`);
  process.exit(1);
}

const wanted = 22;
const major = Number(process.versions.node.split(".")[0]);
if (major !== wanted) {
  console.warn(`
  ⚠ Node ${process.versions.node} — the team uses Node ${wanted} (TOOLS.md).
    Continuing, but run \`nvm use\` in the repo to match the others.
`);
}
