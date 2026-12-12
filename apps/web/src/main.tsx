import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { createBrowserRouter, RouterProvider } from "react-router-dom";
import { GlobalProviders } from "~/providers/global";
import { App } from "~/src/App";
import "~/globals.css";

const router = createBrowserRouter([{ path: "*", element: <App /> }]);

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <GlobalProviders>
      <RouterProvider router={router} />
    </GlobalProviders>
  </StrictMode>,
);
