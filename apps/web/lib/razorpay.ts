export interface RazorpaySubscriptionHandlerResponse {
  razorpay_payment_id: string;
  razorpay_subscription_id: string;
  razorpay_signature: string;
}

export interface RazorpayOrderHandlerResponse {
  razorpay_payment_id: string;
  razorpay_order_id: string;
  razorpay_signature: string;
}

export interface RazorpayCheckoutOptions {
  key: string;
  subscription_id: string;
  name: string;
  description?: string;
  image?: string;
  prefill?: { name?: string; email?: string; contact?: string };
  theme?: { color?: string };
  handler: (response: RazorpaySubscriptionHandlerResponse) => void;
  modal?: { ondismiss?: () => void };
}

export interface RazorpayOrderCheckoutOptions {
  key: string;
  order_id: string;
  amount: number;
  currency: string;
  name: string;
  description?: string;
  image?: string;
  prefill?: { name?: string; email?: string; contact?: string };
  theme?: { color?: string };
  handler: (response: RazorpayOrderHandlerResponse) => void;
  modal?: { ondismiss?: () => void };
}

interface RazorpayCheckoutInstance {
  open(): void;
  on(
    event: "payment.failed",
    handler: (response: { error?: { description?: string } }) => void,
  ): void;
}

interface RazorpayConstructor {
  new (options: RazorpayCheckoutOptions): RazorpayCheckoutInstance;
  new (options: RazorpayOrderCheckoutOptions): RazorpayCheckoutInstance;
}

let checkoutScriptPromise: Promise<RazorpayConstructor> | null = null;

function getRazorpayGlobal(): RazorpayConstructor | undefined {
  return (window as { Razorpay?: RazorpayConstructor }).Razorpay;
}

function ensureRazorpayCheckout(): Promise<RazorpayConstructor> {
  if (checkoutScriptPromise) return checkoutScriptPromise;
  checkoutScriptPromise = new Promise<RazorpayConstructor>((resolve, reject) => {
    if (typeof window === "undefined") {
      reject(new Error("Payment is unavailable"));
      return;
    }
    const existing = getRazorpayGlobal();
    if (existing) {
      resolve(existing);
      return;
    }
    const script = document.createElement("script");
    script.src = "https://checkout.razorpay.com/v1/checkout.js";
    script.async = true;
    script.onload = () => {
      const ctor = getRazorpayGlobal();
      if (ctor) resolve(ctor);
      else reject(new Error("Razorpay failed to initialise"));
    };
    script.onerror = () => {
      checkoutScriptPromise = null;
      reject(new Error("Could not load the payment gateway"));
    };
    document.body.appendChild(script);
  });
  return checkoutScriptPromise;
}

/** Loads the Razorpay Checkout script once and resolves with the constructor. */
export function loadRazorpayCheckout(): Promise<RazorpayConstructor> {
  return ensureRazorpayCheckout();
}

/** Loads the shared checkout script for flows with their own option types. */
export function loadRazorpayCheckoutScript(): Promise<void> {
  return ensureRazorpayCheckout().then(() => undefined);
}
