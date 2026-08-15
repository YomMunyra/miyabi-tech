import { LoadingIndicator } from "@/components/store/LoadingIndicator";

// Admin pages fetch stats/lists on the server — show the shared spinner while
// the segment streams in so navigation isn't a blank flash.
export default function AdminLoading() {
  return <LoadingIndicator />;
}
