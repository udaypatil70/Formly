export type BillingCurrency = "INR" | "USD";

/** Uses trusted edge country headers where present; unknown locations default to INR. */
export function inferBillingCurrency(headers: Pick<Headers, "get">): BillingCurrency {
  const country = (
    headers.get("cf-ipcountry") ??
    headers.get("x-vercel-ip-country") ??
    headers.get("cloudfront-viewer-country") ??
    ""
  )
    .trim()
    .toUpperCase();

  if (country === "IN") return "INR";
  if (/^[A-Z]{2}$/.test(country) && country !== "XX" && country !== "T1") {
    return "USD";
  }
  return "INR";
}
