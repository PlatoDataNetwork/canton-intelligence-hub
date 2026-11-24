import SNAPSHOT from "@/data/intel-snapshot.json";
import URLS from "@/data/intel-published-urls.json";
import { isPublishedSignal } from "./feed-publication";

// Verified startup rows render immediately; source discovery remains untouched.
const ready = new Set(URLS);
export default SNAPSHOT.filter((item) => isPublishedSignal(item, ready));