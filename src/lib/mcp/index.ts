import { defineMcp } from "@lovable.dev/mcp-js";
import searchEcosystem from "./tools/search-ecosystem";
import getProject from "./tools/get-project";
import listProjects from "./tools/list-projects";
import ecosystemStats from "./tools/ecosystem-stats";
import projectSources from "./tools/project-sources";
import projectRepos from "./tools/project-repos";
import projectActivity from "./tools/project-activity";
import datasetMetadata from "./tools/dataset-metadata";
import recentChanges from "./tools/recent-changes";

export default defineMcp({
  name: "canton-infiniti",
  title: "Canton Infiniti",
  version: "0.2.0",
  instructions:
    "Canton ecosystem research tools from Canton Signals (Infiniti Signals). Search companies, their homepages and GitHub, canton.network pages, the Infiniti Deep Dive white paper and news; fetch full project profiles; get ecosystem stats. Data is a public snapshot.",
  tools: [searchEcosystem, getProject, listProjects, ecosystemStats, projectSources, projectRepos, projectActivity, recentChanges, datasetMetadata],
});
