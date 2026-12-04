import Client from "./client";

export const metadata = {
  title: "One move | Wayfind",
  robots: { index: false, follow: true },
};

export default function Page() {
  return <Client />;
}
