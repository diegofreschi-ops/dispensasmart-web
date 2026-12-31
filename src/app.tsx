import { Edit } from "./ui/Edit";
import { Guided } from "./ui/Guided";
import { Home } from "./ui/Home";
import { Share } from "./ui/Share";
import { Stock } from "./ui/Stock";
import { Trash } from "./ui/Trash";
import { View } from "./ui/View";
import { SnackHost, useRoute } from "./ui/common";
import { UI_TEXT_SCALES, useStore } from "./lib/store";

export function App() {
  const route = useRoute();
  // "Testo interfaccia": scala tutti i testi; le schede dell'elenco usano invece "Testo elenco"
  const { prefs } = useStore();
  document.documentElement.style.setProperty("--ts", String(UI_TEXT_SCALES[prefs.uiLevel] ?? 1));
  const [path, qs] = route.slice(1).split("?");
  const params = new URLSearchParams(qs ?? "");
  let page;
  if (path.startsWith("/edit/")) page = <Edit key={route} id={decodeURIComponent(path.slice(6))} />;
  else if (path === "/new") page = <Edit key={route} initialBarcode={params.get("barcode") ?? undefined} />;
  else if (path === "/guided") page = <Guided key={route} barcode={params.get("barcode") ?? ""} fromSearch={params.get("from") === "search"} />;
  else if (path.startsWith("/view/")) page = <View key={path} id={decodeURIComponent(path.slice(6))} />;
  else if (path === "/share") page = <Share />;
  else if (path === "/trash") page = <Trash />;
  else if (path === "/stock") page = <Stock />;
  else page = <Home />;
  return <>{page}<SnackHost /></>;
}
