import { createServerFn } from "@tanstack/react-start";
import type { XDataBundle } from "./x-data";

export const getXData = createServerFn({ method: "GET" }).handler(async (): Promise<XDataBundle> => {
  const { readXData } = await import("./x-data.server");
  return readXData(false);
});

export const refreshXData = createServerFn({ method: "POST" }).handler(async (): Promise<XDataBundle> => {
  const { readXData } = await import("./x-data.server");
  return readXData(true);
});
