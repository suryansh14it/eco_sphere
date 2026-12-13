"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  CheckCircle2,
  Coins,
  Gift,
  Loader2,
  Package,
  ShoppingBag,
  Sparkles,
  Trophy,
} from "lucide-react";
import { PublicHeader } from "@/components/issues/public-header";
import { useAuth } from "@/components/auth-provider";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { toast } from "@/hooks/use-toast";
import { cn } from "@/lib/utils";
import {
  MARKETPLACE_CATEGORIES,
  marketplaceCategoryLabel,
  marketplaceItem,
  type MarketplaceCategory,
  type MarketplaceItem,
} from "@/lib/marketplace-catalog";

interface Redemption {
  id: string;
  itemId: string;
  itemName: string;
  category: MarketplaceCategory;
  xpCost: number;
  status: "processing" | "packed" | "shipped" | "delivered" | "cancelled";
  deliveryNote?: string;
  createdAt: string;
}

interface MarketplacePayload {
  items: MarketplaceItem[];
  categories: typeof MARKETPLACE_CATEGORIES;
  signedIn: boolean;
  role: string | null;
  canRedeem: boolean;
  balance: number;
  level: number;
  redemptions: Redemption[];
}

const STATUS_META: Record<
  Redemption["status"],
  { label: string; className: string }
> = {
  processing: {
    label: "Processing",
    className: "border-amber-200 bg-amber-50 text-amber-700",
  },
  packed: {
    label: "Packed",
    className: "border-sky-200 bg-sky-50 text-sky-700",
  },
  shipped: {
    label: "Shipped",
    className: "border-indigo-200 bg-indigo-50 text-indigo-700",
  },
  delivered: {
    label: "Delivered",
    className: "border-emerald-200 bg-emerald-50 text-emerald-700",
  },
  cancelled: {
    label: "Cancelled",
    className: "border-stone-200 bg-stone-50 text-stone-600",
  },
};

function xpForLevel(level: number) {
  return Math.max(1, level) ** 2 * 10;
}

function progressFor(balance: number, level: number) {
  const floor = Math.max(0, level - 1) ** 2 * 10;
  const ceiling = xpForLevel(level);
  const span = Math.max(ceiling - floor, 1);
  return Math.min(100, Math.max(0, ((balance - floor) / span) * 100));
}

function formatDate(value: string) {
  return new Date(value).toLocaleDateString("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

export default function MarketplacePage() {
  const { user, refreshUser } = useAuth();
  const [data, setData] = useState<MarketplacePayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [category, setCategory] = useState<MarketplaceCategory | "all">("all");
  const [selected, setSelected] = useState<MarketplaceItem | null>(null);
  const [note, setNote] = useState("");
  const [redeeming, setRedeeming] = useState(false);

  const load = useCallback(async () => {
    try {
      const res = await fetch("/api/marketplace", { cache: "no-store" });
      const json = await res.json();
      if (!res.ok || !json.success) {
        throw new Error(json.message || "Could not load the marketplace.");
      }
      setData(json);
      setError("");
    } catch (err: any) {
      setError(err.message || "Could not load the marketplace.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const items = useMemo(() => {
    if (!data) return [];
    if (category === "all") return data.items;
    return data.items.filter((item) => item.category === category);
  }, [data, category]);

  const balance = data?.balance ?? 0;
  const level = data?.level ?? 1;
  const signedIn = Boolean(data?.signedIn);
  const canRedeem = Boolean(signedIn && data?.canRedeem);
  const progress = progressFor(balance, level);
  const nextLevelAt = xpForLevel(level);

  const openRedeem = (item: MarketplaceItem) => {
    setNote("");
    setSelected(item);
  };

  const confirmRedeem = async () => {
    if (!selected) return;
    setRedeeming(true);
    try {
      const res = await fetch("/api/marketplace", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ itemId: selected.id, note }),
      });
      const json = await res.json();

      if (!res.ok || !json.success) {
        if (typeof json.balance === "number") {
          setData((prev) => (prev ? { ...prev, balance: json.balance } : prev));
        }
        throw new Error(json.message || "Could not complete the redemption.");
      }

      setData((prev) =>
        prev
          ? {
              ...prev,
              balance: json.balance,
              level: json.level,
              redemptions: [json.redemption, ...prev.redemptions],
            }
          : prev
      );
      await refreshUser();
      toast({
        title: "Reward redeemed",
        description: json.message,
      });
      setSelected(null);
    } catch (err: any) {
      toast({
        title: "Redemption failed",
        description: err.message || "Please try again.",
        variant: "destructive",
      });
    } finally {
      setRedeeming(false);
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-emerald-50 via-white to-purple-50">
      <PublicHeader />

      <main className="mx-auto max-w-6xl px-4 py-10">
        <section className="overflow-hidden rounded-3xl border border-emerald-100 bg-gradient-to-br from-emerald-600 via-emerald-600 to-green-700 text-white shadow-lg">
          <div className="grid gap-8 p-8 md:grid-cols-[1.4fr_1fr] md:p-10">
            <div>
              <span className="inline-flex items-center gap-2 rounded-full bg-white/15 px-3 py-1 text-xs font-medium uppercase tracking-wide text-emerald-50">
                <ShoppingBag className="h-3.5 w-3.5" />
                XP Marketplace
              </span>
              <h1 className="mt-4 font-serif text-3xl font-bold leading-tight md:text-4xl">
                Turn your impact into everyday green gear
              </h1>
              <p className="mt-3 max-w-xl text-sm leading-6 text-emerald-50/90 md:text-base">
                Every clean-up, planted sapling and issue report earns XP. Spend
                it on low-waste merch made with recycled and organic materials,
                delivered anywhere in India.
              </p>
              <div className="mt-6 flex flex-wrap items-center gap-3 text-sm text-emerald-50/90">
                <span className="inline-flex items-center gap-2">
                  <Package className="h-4 w-4" /> Free delivery over 2,000 XP
                </span>
                <span className="inline-flex items-center gap-2">
                  <Sparkles className="h-4 w-4" /> New drops every season
                </span>
              </div>
            </div>

            <div className="rounded-2xl border border-white/20 bg-white/10 p-5 backdrop-blur">
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium uppercase tracking-wide text-emerald-50/80">
                  Your balance
                </span>
                <Coins className="h-5 w-5 text-amber-300" />
              </div>
              <div className="mt-2 flex items-baseline gap-2">
                <span className="font-serif text-4xl font-bold">
                  {loading ? "—" : balance.toLocaleString()}
                </span>
                <span className="text-sm text-emerald-50/80">XP</span>
              </div>
              <div className="mt-3 flex items-center gap-2 text-sm">
                <Trophy className="h-4 w-4 text-amber-300" />
                Level {level} Eco-Warrior
              </div>
              <div className="mt-3 h-2 overflow-hidden rounded-full bg-white/20">
                <div
                  className="h-full rounded-full bg-amber-300 transition-all"
                  style={{ width: `${progress}%` }}
                />
              </div>
              <p className="mt-2 text-xs text-emerald-50/80">
                {balance.toLocaleString()} / {nextLevelAt.toLocaleString()} XP to
                level {level + 1}
              </p>

              {!loading && !data?.signedIn && (
                <Link href="/login" className="mt-4 block">
                  <Button className="w-full bg-white text-emerald-800 hover:bg-emerald-50">
                    Sign in to redeem
                    <ArrowRight className="ml-2 h-4 w-4" />
                  </Button>
                </Link>
              )}
              {!loading && data?.signedIn && !data.canRedeem && (
                <p className="mt-4 rounded-lg bg-white/10 px-3 py-2 text-xs leading-5 text-emerald-50/90">
                  Redemptions are reserved for community volunteer accounts.
                </p>
              )}
            </div>
          </div>
        </section>

        <div className="mt-8 flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap gap-2">
            <button
              onClick={() => setCategory("all")}
              className={cn(
                "rounded-full border px-4 py-1.5 text-sm font-medium transition",
                category === "all"
                  ? "border-emerald-600 bg-emerald-600 text-white"
                  : "border-emerald-200 bg-white text-emerald-800 hover:bg-emerald-50"
              )}
            >
              All rewards
            </button>
            {MARKETPLACE_CATEGORIES.map((entry) => (
              <button
                key={entry.id}
                onClick={() => setCategory(entry.id)}
                className={cn(
                  "rounded-full border px-4 py-1.5 text-sm font-medium transition",
                  category === entry.id
                    ? "border-emerald-600 bg-emerald-600 text-white"
                    : "border-emerald-200 bg-white text-emerald-800 hover:bg-emerald-50"
                )}
              >
                <span className="mr-1.5">{entry.emoji}</span>
                {entry.label}
              </button>
            ))}
          </div>
          {data?.signedIn && (
            <p className="text-sm text-stone-500">
              Redeeming as{" "}
              <span className="font-medium text-emerald-800">{user?.name}</span>
            </p>
          )}
        </div>

        {loading ? (
          <div className="flex justify-center py-20">
            <Loader2 className="h-8 w-8 animate-spin text-emerald-600" />
          </div>
        ) : error ? (
          <Card className="mt-8 border-amber-200 bg-amber-50">
            <CardContent className="p-6 text-sm text-amber-800">
              {error}{" "}
              <button onClick={load} className="font-semibold underline">
                Try again
              </button>
            </CardContent>
          </Card>
        ) : (
          <div className="mt-6 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {items.map((item) => {
              const affordable = balance >= item.xpCost;
              const disabled = !canRedeem || !affordable;
              return (
                <Card
                  key={item.id}
                  className="group flex flex-col overflow-hidden border-emerald-100 transition hover:-translate-y-0.5 hover:border-emerald-300 hover:shadow-md"
                >
                  <div className="relative -mt-6 aspect-square overflow-hidden bg-emerald-50">
                    <img
                      src={item.image}
                      alt={item.name}
                      loading="lazy"
                      className="h-full w-full object-cover transition duration-300 group-hover:scale-105"
                    />
                    {item.tag && (
                      <span className="absolute left-3 top-3 rounded-full bg-emerald-600 px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-white shadow-sm">
                        {item.tag}
                      </span>
                    )}
                  </div>
                  <CardContent className="flex flex-1 flex-col p-5">
                    <div className="flex items-center justify-between gap-2">
                      <Badge
                        variant="outline"
                        className="border-emerald-200 text-emerald-700"
                      >
                        {marketplaceCategoryLabel(item.category)}
                      </Badge>
                      <span className="inline-flex items-center gap-1 text-sm font-semibold text-emerald-800">
                        <Coins className="h-3.5 w-3.5 text-amber-500" />
                        {item.xpCost.toLocaleString()} XP
                      </span>
                    </div>
                    <h3 className="mt-3 font-serif text-lg font-semibold text-emerald-950">
                      {item.name}
                    </h3>
                    <p className="mt-1 flex-1 text-sm leading-5 text-stone-600">
                      {item.description}
                    </p>
                    <Button
                      onClick={() => {
                        if (!signedIn) {
                          window.location.href = "/login";
                          return;
                        }
                        openRedeem(item);
                      }}
                      disabled={signedIn && disabled}
                      className="mt-4 w-full bg-emerald-600 hover:bg-emerald-700"
                      title={
                        !signedIn
                          ? "Sign in with a community account to redeem"
                          : !canRedeem
                            ? "Sign in with a community account to redeem"
                            : !affordable
                              ? `You need ${(item.xpCost - balance).toLocaleString()} more XP`
                              : undefined
                      }
                    >
                      {!signedIn
                        ? "Sign in to redeem"
                        : !canRedeem
                          ? "Community accounts only"
                          : affordable
                            ? "Redeem reward"
                            : `${(item.xpCost - balance).toLocaleString()} XP short`}
                    </Button>
                  </CardContent>
                </Card>
              );
            })}
          </div>
        )}

        {!loading && data?.signedIn && (
          <section className="mt-12">
            <div className="flex items-center justify-between">
              <h2 className="flex items-center gap-2 font-serif text-2xl font-bold text-emerald-950">
                <Gift className="h-5 w-5 text-emerald-600" />
                Your redemptions
              </h2>
              <span className="text-sm text-stone-500">
                {data.redemptions.length} total
              </span>
            </div>

            {data.redemptions.length === 0 ? (
              <Card className="mt-4 border-dashed border-emerald-200 bg-white/60">
                <CardContent className="flex flex-col items-center px-6 py-10 text-center">
                  <ShoppingBag className="h-8 w-8 text-emerald-400" />
                  <p className="mt-3 font-medium text-emerald-900">
                    No rewards redeemed yet
                  </p>
                  <p className="mt-1 text-sm text-stone-600">
                    Join a project or report an issue to grow your XP, then pick
                    something from the catalogue above.
                  </p>
                  <Link href="/projects" className="mt-4">
                    <Button variant="outline" size="sm">
                      Browse volunteer projects
                      <ArrowRight className="ml-2 h-4 w-4" />
                    </Button>
                  </Link>
                </CardContent>
              </Card>
            ) : (
              <div className="mt-4 space-y-3">
                {data.redemptions.map((redemption) => {
                  const meta = STATUS_META[redemption.status];
                  const catalogItem = marketplaceItem(redemption.itemId);
                  return (
                    <div
                      key={redemption.id}
                      className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-emerald-100 bg-white px-4 py-3"
                    >
                      <div className="flex items-center gap-3">
                        {catalogItem?.image ? (
                          <img
                            src={catalogItem.image}
                            alt={redemption.itemName}
                            loading="lazy"
                            className="h-12 w-12 rounded-lg object-cover"
                          />
                        ) : (
                          <span className="flex h-12 w-12 items-center justify-center rounded-lg bg-emerald-50">
                            <CheckCircle2 className="h-5 w-5 text-emerald-600" />
                          </span>
                        )}
                        <div>
                          <p className="font-medium text-emerald-950">
                            {redemption.itemName}
                          </p>
                          <p className="text-xs text-stone-500">
                            {formatDate(redemption.createdAt)} ·{" "}
                            {redemption.xpCost.toLocaleString()} XP
                            {redemption.deliveryNote
                              ? ` · ${redemption.deliveryNote}`
                              : ""}
                          </p>
                        </div>
                      </div>
                      <Badge variant="outline" className={meta.className}>
                        {meta.label}
                      </Badge>
                    </div>
                  );
                })}
              </div>
            )}
          </section>
        )}

        <p className="mt-10 text-center text-xs text-stone-400">
          Product photography from Unsplash, Wikimedia Commons and Flickr
          contributors.
        </p>
      </main>

      <AlertDialog
        open={Boolean(selected)}
        onOpenChange={(open) => {
          if (!open && !redeeming) setSelected(null);
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Redeem {selected?.name}?</AlertDialogTitle>
            <AlertDialogDescription>
              {selected && (
                <>
                  This will deduct{" "}
                  <span className="font-semibold text-emerald-800">
                    {selected.xpCost.toLocaleString()} XP
                  </span>{" "}
                  from your balance, leaving{" "}
                  <span className="font-semibold text-emerald-800">
                    {Math.max(balance - selected.xpCost, 0).toLocaleString()} XP
                  </span>
                  . Our team will email you when the reward is packed.
                </>
              )}
            </AlertDialogDescription>
          </AlertDialogHeader>

          <div>
            <label
              htmlFor="delivery-note"
              className="text-sm font-medium text-stone-700"
            >
              Delivery note{" "}
              <span className="font-normal text-stone-400">(optional)</span>
            </label>
            <input
              id="delivery-note"
              value={note}
              onChange={(event) => setNote(event.target.value)}
              maxLength={180}
              placeholder="Size, landmark, or preferred delivery window"
              className="mt-1.5 w-full rounded-lg border border-emerald-200 bg-white px-3 py-2 text-sm text-stone-800 outline-none focus:border-emerald-500"
            />
          </div>

          <AlertDialogFooter>
            <AlertDialogCancel disabled={redeeming}>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={(event) => {
                event.preventDefault();
                confirmRedeem();
              }}
              disabled={redeeming}
              className="bg-emerald-600 hover:bg-emerald-700"
            >
              {redeeming ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  Redeeming…
                </>
              ) : (
                "Confirm redemption"
              )}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
