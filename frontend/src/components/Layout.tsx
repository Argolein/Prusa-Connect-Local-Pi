import { Outlet } from "react-router-dom";
import { TopBar } from "./TopBar";
import { Nav } from "./Nav";

export function Layout() {
  return (
    <div className="min-h-full flex flex-col bg-bg-base">
      <TopBar />
      <Nav />
      <main className="flex-1 p-4 md:p-6 max-w-[1400px] w-full mx-auto">
        <Outlet />
      </main>
    </div>
  );
}
