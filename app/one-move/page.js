import Client from "./client";

export const metadata = {
  title: "One move | AI Local Decision Engine",
  description: "Tell us the mood. Get your one move nearby.",
  robots: { index: false, follow: true },
};

export default function Page() {
  return <Client />;
}
