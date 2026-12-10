import { useRef, useState } from "react";
import { QRCodeCanvas } from "qrcode.react";
import {
  Globe2Icon,
  LockKeyholeIcon,
  CheckIcon,
  Code2Icon,
  CopyIcon,
  DownloadIcon,
  LinkedinIcon,
  MessageCircleIcon,
  QrCodeIcon,
  TwitterIcon,
} from "lucide-react";
import { toast } from "sonner";

import { Button } from "~/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "~/components/ui/dialog";
import { Input } from "~/components/ui/input";
import { Switch } from "~/components/ui/switch";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "~/components/ui/tabs";
import { cn } from "~/lib/utils";

type ShareTarget = {
  id: string;
  title: string;
  slug: string;
  visibility: "public" | "unlisted";
  customDomain?: string | null;
  customDomainStatus?: "pending" | "verified" | "failed" | null;
} | null;

export function ShareDialog({
  form,
  open,
  onOpenChange,
  onVisibilityChange,
}: {
  form: ShareTarget;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onVisibilityChange: (visibility: "public" | "unlisted") => Promise<void>;
}) {
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [embedType, setEmbedType] = useState<"iframe" | "script">("iframe");
  const [visibilitySaving, setVisibilitySaving] = useState(false);
  const qrRef = useRef<HTMLCanvasElement>(null);

  if (!form) return null;

  // Only a domain whose ownership has been proven is shareable. An unverified
  // domain would hand out a URL that resolves to nothing.
  const isDomainLive = Boolean(
    form.customDomain && form.customDomainStatus === "verified",
  );
  // Custom domains are served over TLS; fall back to the page's own scheme so
  // a local http build still produces a usable link.
  const domainScheme = window.location.protocol === "http:" ? "http:" : "https:";
  const url = isDomainLive
    ? `${domainScheme}//${form.customDomain}`
    : `${window.location.origin}/form/${form.slug}`;
  const shareText = `Check out "${form.title}" on Formly`;
  const iframeCode = `<iframe src="${url}" width="100%" height="640" style="border:0;border-radius:12px" loading="lazy" allowfullscreen></iframe>`;
  const scriptCode = `<script src="${window.location.origin}/embed.js" data-form="${form.slug}" async></script>`;
  const embedCode = embedType === "iframe" ? iframeCode : scriptCode;

  const changeVisibility = async (isPublic: boolean) => {
    setVisibilitySaving(true);
    try {
      await onVisibilityChange(isPublic ? "public" : "unlisted");
    } finally {
      setVisibilitySaving(false);
    }
  };

  const copy = (key: string, text: string, label: string) => async () => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKey(key);
      toast.success(`${label} copied to clipboard`);
      window.setTimeout(() => setCopiedKey((k) => (k === key ? null : k)), 1600);
    } catch {
      toast.error("Clipboard unavailable in this browser");
    }
  };

  const openShare = (shareUrl: string) => {
    window.open(shareUrl, "_blank", "noopener,noreferrer");
  };

  const downloadQr = () => {
    const canvas = qrRef.current;
    if (!canvas) return;
    const link = document.createElement("a");
    link.href = canvas.toDataURL("image/png");
    link.download = `${form.slug}-qr.png`;
    link.click();
    toast.success("QR code downloaded");
  };

  const socials = [
    {
      key: "twitter",
      label: "Twitter / X",
      className: "hover:border-zinc-400 hover:text-zinc-900",
      href: `https://twitter.com/intent/tweet?text=${encodeURIComponent(shareText)}&url=${encodeURIComponent(url)}`,
      icon: TwitterIcon,
    },
    {
      key: "linkedin",
      label: "LinkedIn",
      className: "hover:text-blue-700",
      href: `https://www.linkedin.com/sharing/share-offsite/?url=${encodeURIComponent(url)}`,
      icon: LinkedinIcon,
    },
    {
      key: "whatsapp",
      label: "WhatsApp",
      className: "hover:text-green-600",
      href: `https://wa.me/?text=${encodeURIComponent(`${shareText} ${url}`)}`,
      icon: MessageCircleIcon,
    },
  ];

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Share &ldquo;{form.title}&rdquo;</DialogTitle>
          <DialogDescription>
            Share this link anywhere, or grab a QR code your audience can scan.
          </DialogDescription>
        </DialogHeader>

        {form.customDomain && !isDomainLive ? (
          <p className="rounded-lg border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-xs text-amber-200">
            {form.customDomain} is not verified yet, so the link below still uses
            your Formly address. Finish DNS verification to switch over.
          </p>
        ) : null}

        <div className="flex items-center justify-between gap-4 rounded-lg border border-border/60 p-3">
          <div className="flex items-start gap-3">
            {form.visibility === "public" ? (
              <Globe2Icon className="text-violet-400 mt-0.5 size-4" aria-hidden="true" />
            ) : (
              <LockKeyholeIcon className="text-muted-foreground mt-0.5 size-4" aria-hidden="true" />
            )}
            <div>
              <label htmlFor="form-public-visibility" className="text-sm font-medium">
                List this form on Explore
              </label>
              <p className="text-muted-foreground mt-0.5 text-xs leading-relaxed">
                {form.visibility === "public"
                  ? "Anyone can discover this published form."
                  : "Only people with the direct link can find this form."}
              </p>
            </div>
          </div>
          <Switch
            id="form-public-visibility"
            checked={form.visibility === "public"}
            disabled={visibilitySaving}
            onCheckedChange={(checked) => void changeVisibility(checked)}
            aria-label="List this form on Explore"
          />
        </div>

        <div className="flex items-center gap-2">
          <Input readOnly value={url} className="font-mono text-xs" />
          <Button
            variant="outline"
            size="icon"
            className="shrink-0"
            aria-label="Copy form link"
            onClick={copy("link", url, "Link")}
          >
            {copiedKey === "link" ? (
              <CheckIcon className="text-green-600" />
            ) : (
              <CopyIcon />
            )}
          </Button>
        </div>

        <div className="grid grid-cols-3 gap-2">
          {socials.map((social) => (
            <Button
              key={social.key}
              variant="outline"
              className={cn(
                "flex flex-col items-center gap-1.5 py-3 text-xs font-medium",
                social.className,
              )}
              onClick={() => openShare(social.href)}
            >
              <social.icon className="size-4" />
              {social.label}
            </Button>
          ))}
        </div>

        <Tabs defaultValue="qr">
          <TabsList className="grid w-full grid-cols-2">
            <TabsTrigger value="qr">
              <QrCodeIcon />
              QR code
            </TabsTrigger>
            <TabsTrigger value="embed">
              <Code2Icon />
              Embed
            </TabsTrigger>
          </TabsList>

          <TabsContent value="qr" className="pt-4">
            <div className="flex flex-col items-center gap-3">
              <div className="rounded-lg border bg-white p-3">
                <QRCodeCanvas
                  ref={qrRef}
                  value={url}
                  size={180}
                  level="M"
                  marginSize={2}
                  bgColor="#ffffff"
                  fgColor="#18181b"
                  title={`QR code for ${url}`}
                />
              </div>
              <p className="text-muted-foreground text-xs text-center">
                Scan to open the form on any device.
              </p>
              <Button variant="outline" size="sm" onClick={downloadQr}>
                <DownloadIcon />
                Download PNG
              </Button>
            </div>
          </TabsContent>

          <TabsContent value="embed" className="pt-4">
            <div className="space-y-3">
              <div className="flex items-center gap-2">
                <span className="text-muted-foreground text-xs">Type</span>
                <div className="bg-muted flex items-center rounded-md border p-0.5">
                  {(["iframe", "script"] as const).map((type) => (
                    <button
                      key={type}
                      type="button"
                      onClick={() => setEmbedType(type)}
                      className={cn(
                        "rounded px-2.5 py-1 text-xs font-medium capitalize transition-colors",
                        embedType === type
                          ? "bg-background text-foreground shadow-sm"
                          : "text-muted-foreground hover:text-foreground",
                      )}
                    >
                      {type}
                    </button>
                  ))}
                </div>
              </div>

              <div className="border-input bg-muted relative rounded-md border p-3">
                <code className="font-mono text-muted-foreground block text-xs break-all whitespace-pre-wrap">
                  {embedCode}
                </code>
              </div>
              <Button
                variant="outline"
                size="sm"
                className="w-full"
                onClick={copy("embed", embedCode, "Embed code")}
              >
                {copiedKey === "embed" ? (
                  <>
                    <CheckIcon className="text-green-600" />
                    Copied
                  </>
                ) : (
                  <>
                    <CopyIcon />
                    Copy embed code
                  </>
                )}
              </Button>
              <p className="text-muted-foreground text-xs leading-relaxed">
                {embedType === "iframe"
                  ? "Paste the iframe anywhere in your site to show the form directly."
                  : "Paste the script tag exactly where you want the form to appear. It builds a responsive frame automatically."}
              </p>
            </div>
          </TabsContent>
        </Tabs>
      </DialogContent>
    </Dialog>
  );
}