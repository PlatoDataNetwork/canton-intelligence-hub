import { defineMcp } from "@lovable.dev/mcp-js";
import searchEcosystem from "./tools/search-ecosystem";
import getProject from "./tools/get-project";
import listProjects from "./tools/list-projects";
import ecosystemStats from "./tools/ecosystem-stats";

export default defineMcp({
  name: "canton-infiniti",
  title: "Canton Infiniti",
  version: "0.1.0",
  instructions:
    "Canton ecosystem research tools from Canton Intelligence (Infiniti Signals). Search companies, their homepages and GitHub, canton.network pages, the Canton Deep Dive white paper and news; fetch full project profiles; get ecosystem stats. Data is a public snapshot.",
  tools: [searchEcosystem, getProject, listProjects, ecosystemStats],
});
