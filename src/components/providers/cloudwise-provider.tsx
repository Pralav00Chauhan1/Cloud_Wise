"use client";

import * as React from "react";
import { DEFAULT_WORKLOAD_INPUT } from "@/config/cloud-pricing";
import { analyzeWorkload } from "@/lib/calculations/cloud-engine";
import { formatCurrency } from "@/utils/format";
import type {
  AnalysisResult,
  CurrencyCode,
  DecisionWeights,
  RegionId,
  WorkloadInput,
} from "@/types/cloudwise";

interface CloudWiseContextValue {
  activeInput: WorkloadInput;
  activeAnalysis: AnalysisResult;
  isAnalyzing: boolean;
  analyzeError: string | null;
  currency: CurrencyCode;
  exchangeRateToInr: number;
  organizationName: string;
  defaultRegion: RegionId;
  customWeights: DecisionWeights | null;
  dbStatus: "checking" | "connected" | "not-configured" | "error";
  setCurrency: (currency: CurrencyCode) => void;
  setActiveWorkload: (input: WorkloadInput, analysis: AnalysisResult) => void;
  runAnalyze: (input: WorkloadInput, weights?: Partial<DecisionWeights> | null) => Promise<AnalysisResult>;
  refreshHealth: () => Promise<void>;
  refreshSettings: () => Promise<void>;
  formatMoney: (amountUsd: number, opts?: { maximumFractionDigits?: number; compact?: boolean }) => string;
}

const CloudWiseContext = React.createContext<CloudWiseContextValue | null>(null);

const INITIAL_ANALYSIS = analyzeWorkload(DEFAULT_WORKLOAD_INPUT);

export function CloudWiseProvider({ children }: { children: React.ReactNode }) {
  const [activeInput, setActiveInput] = React.useState<WorkloadInput>(DEFAULT_WORKLOAD_INPUT);
  const [activeAnalysis, setActiveAnalysis] = React.useState<AnalysisResult>(INITIAL_ANALYSIS);
  const [isAnalyzing, setIsAnalyzing] = React.useState(false);
  const [analyzeError, setAnalyzeError] = React.useState<string | null>(null);

  const [currency, setCurrencyState] = React.useState<CurrencyCode>("USD");
  const [exchangeRateToInr, setExchangeRateToInr] = React.useState(84);
  const [organizationName, setOrganizationName] = React.useState("CloudWise Advisory Lab");
  const [defaultRegion, setDefaultRegion] = React.useState<RegionId>("ap-south-1");
  const [customWeights, setCustomWeights] = React.useState<DecisionWeights | null>(null);
  const [dbStatus, setDbStatus] = React.useState<
    "checking" | "connected" | "not-configured" | "error"
  >("checking");

  const refreshHealth = React.useCallback(async () => {
    try {
      const res = await fetch("/api/health", { cache: "no-store" });
      const data = (await res.json()) as { database?: { status?: string } };
      const status = data?.database?.status;
      if (status === "connected") setDbStatus("connected");
      else if (status === "not_configured") setDbStatus("not-configured");
      else setDbStatus("error");
    } catch {
      setDbStatus("error");
    }
  }, []);

  const refreshSettings = React.useCallback(async () => {
    try {
      const res = await fetch("/api/settings", { cache: "no-store" });
      if (!res.ok) return;
      const data = (await res.json()) as {
        settings?: {
          currency?: CurrencyCode;
          exchangeRateToInr?: number;
          organizationName?: string;
          defaultRegion?: RegionId;
          customWeightsJson?: DecisionWeights | null;
        };
      };
      if (data.settings) {
        if (data.settings.currency === "USD" || data.settings.currency === "INR") {
          setCurrencyState(data.settings.currency);
        }
        if (typeof data.settings.exchangeRateToInr === "number") {
          setExchangeRateToInr(data.settings.exchangeRateToInr);
        }
        if (data.settings.organizationName) {
          setOrganizationName(data.settings.organizationName);
        }
        if (data.settings.defaultRegion) {
          setDefaultRegion(data.settings.defaultRegion);
        }
        if (data.settings.customWeightsJson) {
          setCustomWeights(data.settings.customWeightsJson);
        }
      }
    } catch {
      // Keep config defaults if settings endpoint unreachable
    }
  }, []);

  React.useEffect(() => {
    let active = true;
    fetch("/api/health", { cache: "no-store" })
      .then((res) => res.json())
      .then((data: { database?: { status?: string } }) => {
        if (!active) return;
        const status = data?.database?.status;
        if (status === "connected") setDbStatus("connected");
        else if (status === "not_configured") setDbStatus("not-configured");
        else setDbStatus("error");
      })
      .catch(() => {
        if (active) setDbStatus("error");
      });

    fetch("/api/settings", { cache: "no-store" })
      .then((res) => (res.ok ? res.json() : null))
      .then(
        (
          data: {
            settings?: {
              currency?: CurrencyCode;
              exchangeRateToInr?: number;
              organizationName?: string;
              defaultRegion?: RegionId;
              customWeightsJson?: DecisionWeights | null;
            };
          } | null
        ) => {
          if (!active || !data?.settings) return;
          if (data.settings.currency === "USD" || data.settings.currency === "INR") {
            setCurrencyState(data.settings.currency);
          }
          if (typeof data.settings.exchangeRateToInr === "number") {
            setExchangeRateToInr(data.settings.exchangeRateToInr);
          }
          if (data.settings.organizationName) {
            setOrganizationName(data.settings.organizationName);
          }
          if (data.settings.defaultRegion) {
            setDefaultRegion(data.settings.defaultRegion);
          }
          if (data.settings.customWeightsJson) {
            setCustomWeights(data.settings.customWeightsJson);
          }
        }
      )
      .catch(() => {});

    return () => {
      active = false;
    };
  }, []);

  const runAnalyze = React.useCallback(
    async (input: WorkloadInput, weights?: Partial<DecisionWeights> | null) => {
      setIsAnalyzing(true);
      setAnalyzeError(null);
      try {
        const res = await fetch("/api/analyze", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ input, customWeights: weights ?? customWeights }),
        });
        const data = await res.json();
        if (!res.ok) {
          throw new Error(data?.error ?? "Workload analysis failed.");
        }
        setActiveInput(data.input);
        setActiveAnalysis(data.analysis);
        return data.analysis as AnalysisResult;
      } catch (err) {
        const msg = err instanceof Error ? err.message : "Failed to analyze workload.";
        setAnalyzeError(msg);
        throw err;
      } finally {
        setIsAnalyzing(false);
      }
    },
    [customWeights]
  );

  const setActiveWorkload = React.useCallback((input: WorkloadInput, analysis: AnalysisResult) => {
    setActiveInput(input);
    setActiveAnalysis(analysis);
  }, []);

  const formatMoney = React.useCallback(
    (amountUsd: number, opts?: { maximumFractionDigits?: number; compact?: boolean }) =>
      formatCurrency(amountUsd, currency, exchangeRateToInr, opts),
    [currency, exchangeRateToInr]
  );

  const value = React.useMemo<CloudWiseContextValue>(
    () => ({
      activeInput,
      activeAnalysis,
      isAnalyzing,
      analyzeError,
      currency,
      exchangeRateToInr,
      organizationName,
      defaultRegion,
      customWeights,
      dbStatus,
      setCurrency: setCurrencyState,
      setActiveWorkload,
      runAnalyze,
      refreshHealth,
      refreshSettings,
      formatMoney,
    }),
    [
      activeInput,
      activeAnalysis,
      isAnalyzing,
      analyzeError,
      currency,
      exchangeRateToInr,
      organizationName,
      defaultRegion,
      customWeights,
      dbStatus,
      setActiveWorkload,
      runAnalyze,
      refreshHealth,
      refreshSettings,
      formatMoney,
    ]
  );

  return <CloudWiseContext.Provider value={value}>{children}</CloudWiseContext.Provider>;
}

export function useCloudWise() {
  const ctx = React.useContext(CloudWiseContext);
  if (!ctx) throw new Error("useCloudWise must be used inside CloudWiseProvider");
  return ctx;
}
