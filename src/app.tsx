import { Edit } from "./ui/Edit";
import { Guided } from "./ui/Guided";
import { Home } from "./ui/Home";
import { Share } from "./ui/Share";
import { Trash } from "./ui/Trash";
import { SnackHost, useRoute } from "./ui/common";

export function App() {
  const route = useRoute();
  const [path, qs] = route.slice(1).split("?");
  const params = new URLSearchParams(qs ?? "");
  let page;
  if (path.startsWith("/edit/")) page = <Edit key={route} id={decodeURIComponent(path.slice(6))} />;
  else if (path === "/new") page = <Edit key={route} initialBarcode={params.get("barcode") ?? undefined} />;
  else if (path === "/guided" && params.get("barcode")) page = <Guided key={route} barcode={params.get("barcode")!} />;
  else if (path === "/share") page = <Share />;
  else if (path === "/trash") page = <Trash />;
  else page = <Home />;
  return <>{page}<SnackHost /></>;
}
