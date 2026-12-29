import { createRoot } from "react-dom/client";
import Planner from "../src/components/planner/Planner";
import { startSync } from "../src/components/planner/sync";

startSync().then(() => createRoot(document.getElementById("root")!).render(<div className="fixed inset-0 overflow-hidden"><Planner /></div>));
