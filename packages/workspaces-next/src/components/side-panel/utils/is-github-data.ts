import type { GithubData, GithubResponse } from "../side-panel-types";

export const isGithubData = (response: GithubResponse | undefined): response is GithubData =>
  Boolean(response?.available);
