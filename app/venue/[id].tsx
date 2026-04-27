import { useEffect, useMemo, useRef, useState } from "react";
import {
  ActivityIndicator,
  AppState,
  AppStateStatus,
  SafeAreaView,
  StyleSheet,
  Text,
  View,
  ScrollView,
} from "react-native";
import { Stack, useLocalSearchParams } from "expo-router";

const API_BASE_URL =
  "https://ym00h17di4.execute-api.us-east-1.amazonaws.com/default";

const DETAIL_REFRESH_MS = 10 * 1000;

type VenueSnapshot = {
  venueId: string;
  venueName: string;
  neighborhood?: string;
  distanceMeters?: number;
  currentVisitors: number;
  entries15m: number;
  exits15m: number;
  popularityScore: number;
  updatedAt?: string;
};

function getTrendMeta(venue: VenueSnapshot) {
  const entries = venue.entries15m ?? 0;
  const exits = venue.exits15m ?? 0;
  const visitors = venue.currentVisitors ?? 0;
  const netFlow = entries - exits;

  if (netFlow >= 12 || (entries >= 18 && visitors >= 20)) {
    return {
      label: "Blowing Up",
      emoji: "🔥",
    };
  }

  if (netFlow >= 5 || entries >= 10) {
    return {
      label: "Picking Up",
      emoji: "📈",
    };
  }

  if (netFlow <= -6 || (exits > entries && visitors < 10)) {
    return {
      label: "Cooling Off",
      emoji: "📉",
    };
  }

  return {
    label: "Steady",
    emoji: "⚡",
  };
}

function getWhyItsHot(venue: VenueSnapshot) {
  const entries = venue.entries15m ?? 0;
  const exits = venue.exits15m ?? 0;
  const visitors = venue.currentVisitors ?? 0;
  const netFlow = entries - exits;

  if (entries >= 20) return `+${entries} arrivals in the last 15 min`;
  if (netFlow >= 10) return `${netFlow} more entering than leaving`;
  if (visitors >= 40) return `${visitors} people there right now`;
  if (entries >= 10) return `${entries} new people showed up`;
  if (exits > entries) return "Still active, but slowing down";
  if (visitors >= 15) return "Consistently active right now";

  return "One of the liveliest spots nearby";
}

function formatDistance(distanceMeters?: number) {
  if (!distanceMeters || distanceMeters <= 0) return "Trending now";

  const miles = distanceMeters / 1609.34;

  if (miles < 0.2) return "Nearby";
  if (miles < 10) return `${miles.toFixed(1)} mi away`;

  return `${Math.round(miles)} mi away`;
}

export default function VenueDetailScreen() {
  const params = useLocalSearchParams();

  const venueId = String(params.id ?? "");
  const initialVenueName = String(params.venueName ?? "Venue");
  const rank = Number(params.rank ?? 0);

  const [venue, setVenue] = useState<VenueSnapshot>({
    venueId,
    venueName: initialVenueName,
    neighborhood: String(params.neighborhood ?? "Unknown"),
    distanceMeters: Number(params.distanceMeters ?? 0),
    currentVisitors: Number(params.currentVisitors ?? 0),
    entries15m: Number(params.entries15m ?? 0),
    exits15m: Number(params.exits15m ?? 0),
    popularityScore: Number(params.popularityScore ?? 0),
    updatedAt: String(params.updatedAt ?? ""),
  });

  const [loading, setLoading] = useState(false);
  const [statusText, setStatusText] = useState("Live now");  const mountedRef = useRef(true);
  const intervalRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const appState = useRef<AppStateStatus>(AppState.currentState);

  const trend = useMemo(() => getTrendMeta(venue), [venue]);
  const whyItsHot = useMemo(() => getWhyItsHot(venue), [venue]);

  const netFlow = useMemo(() => {
    return (venue.entries15m ?? 0) - (venue.exits15m ?? 0);
  }, [venue.entries15m, venue.exits15m]);

  const trendReason = useMemo(() => {
    if (trend.label === "Blowing Up") {
      return "This place is gaining momentum fast and drawing a strong crowd.";
    }

    if (trend.label === "Picking Up") {
      return "Traffic is rising and more people are arriving than leaving.";
    }

    if (trend.label === "Cooling Off") {
      return "Activity is still live, but the pace is slowing down.";
    }

    return "Traffic looks balanced right now with steady movement.";
  }, [trend.label]);

  const loadVenueSnapshot = async () => {
    try {
      if (!venueId) {
        throw new Error("Missing venue id");
      }

      if (mountedRef.current) {
        setLoading(true);
      }

      const response = await fetch(`${API_BASE_URL}/get-hot-venues`);
      const data = await response.json();

      if (!response.ok || !data?.ok) {
        throw new Error(data?.message || "Failed to load venue details");
      }

      const venues = Array.isArray(data.venues) ? data.venues : [];
      const latestVenue = venues.find((v: VenueSnapshot) => v.venueId === venueId);

      if (!latestVenue) {
        if (mountedRef.current) {
          setStatusText("Venue not found in live rankings right now.");
        }
        return;
      }

      if (!mountedRef.current) return;

      setVenue((prev) => ({
        ...prev,
        ...latestVenue,
        venueName: latestVenue.venueName || prev.venueName,
        neighborhood: latestVenue.neighborhood || prev.neighborhood,
        distanceMeters:
          latestVenue.distanceMeters !== undefined
            ? latestVenue.distanceMeters
            : prev.distanceMeters,
      }));

      setStatusText(
        latestVenue.updatedAt
          ? `Live now • updated ${new Date(latestVenue.updatedAt).toLocaleTimeString([], {
               hour: "numeric",
                minute: "2-digit",
             })}`
         : "Live now"
);

    } catch (error: any) {
      console.log("VENUE DETAIL REFRESH ERROR", error);
      if (mountedRef.current) {
        setStatusText(`Live update error: ${error?.message || "Unknown error"}`);
      }
    } finally {
      if (mountedRef.current) {
        setLoading(false);
      }
    }
  };

  const startLiveUpdates = () => {
    if (intervalRef.current) {
      clearInterval(intervalRef.current);
    }

    intervalRef.current = setInterval(() => {
      if (appState.current === "active") {
        loadVenueSnapshot();
      }
    }, DETAIL_REFRESH_MS);
  };

  const stopLiveUpdates = () => {
    if (intervalRef.current) {
      clearInterval(intervalRef.current);
      intervalRef.current = null;
    }
  };

  useEffect(() => {
    mountedRef.current = true;

    loadVenueSnapshot();
    startLiveUpdates();

    const subscription = AppState.addEventListener("change", (nextState) => {
      appState.current = nextState;

      if (nextState === "active") {
        loadVenueSnapshot();
        startLiveUpdates();
      } else {
        stopLiveUpdates();
      }
    });

    return () => {
      mountedRef.current = false;
      stopLiveUpdates();
      subscription.remove();
    };
  }, [venueId]);

  return (
    <>
      <Stack.Screen
        options={{
          headerShown: true,
          title: venue.venueName || "Venue",
          headerBackTitle: "Back",
        }}
      />

      <SafeAreaView style={styles.container}>
        <ScrollView
          contentContainerStyle={styles.scrollContent}
          showsVerticalScrollIndicator={false}
        >
          <Text style={styles.eyebrow}>LIVE VENUE</Text>
          <Text style={styles.title}>{venue.venueName}</Text>

          <Text style={styles.meta}>
            {venue.neighborhood || "Unknown"} •{" "}
            {formatDistance(venue.distanceMeters)}
          </Text>

          <View style={styles.statusBox}>
            <Text style={styles.statusText}>{statusText}</Text>
          </View>

          {loading ? (
            <ActivityIndicator size="large" style={{ marginBottom: 16 }} />
          ) : null}

          <View style={styles.heroCard}>
            <View style={styles.heroTopRow}>
              <View style={styles.heroBadgesRow}>
                {rank > 0 && (
                  <View style={styles.rankBadge}>
                    <Text style={styles.rankBadgeText}>#{rank}</Text>
                  </View>
                )}

                <View style={styles.trendPill}>
                  <Text style={styles.trendPillText}>
                    {trend.emoji} {trend.label}
                  </Text>
                </View>
              </View>

              <Text style={styles.liveScore}>
                Score {Math.round(venue.popularityScore ?? 0)}
              </Text>
            </View>

            <Text style={styles.heroNumber}>{venue.currentVisitors}</Text>
            <Text style={styles.heroLabel}>people here right now</Text>

            <Text style={styles.heroReason}>{whyItsHot}</Text>

            {rank === 1 && (
              <Text style={styles.topSpotText}>#1 spot in your area right now</Text>
            )}
          </View>

          <View style={styles.metricsRow}>
            <View style={styles.metricCard}>
              <Text style={styles.metricValue}>+{venue.entries15m}</Text>
              <Text style={styles.metricLabel}>arrivals</Text>
              <Text style={styles.metricSubtext}>last 15 min</Text>
            </View>

            <View style={styles.metricCard}>
              <Text style={styles.metricValue}>-{venue.exits15m}</Text>
              <Text style={styles.metricLabel}>exits</Text>
              <Text style={styles.metricSubtext}>last 15 min</Text>
            </View>
          </View>

          <View style={styles.card}>
            <Text style={styles.sectionTitle}>Why it’s hot</Text>
            <Text style={styles.statusBadge}>
              {trend.emoji} {trend.label}
            </Text>
            <Text style={styles.reason}>{trendReason}</Text>
          </View>

          <View style={styles.card}>
            <Text style={styles.sectionTitle}>Movement snapshot</Text>

            <View style={styles.snapshotRow}>
              <Text style={styles.snapshotLabel}>Net flow</Text>
              <Text
                style={[
                  styles.snapshotValue,
                  netFlow > 0
                    ? styles.positiveText
                    : netFlow < 0
                    ? styles.negativeText
                    : styles.neutralText,
                ]}
              >
                {netFlow > 0 ? "+" : ""}
                {netFlow}
              </Text>
            </View>

            <View style={styles.snapshotRow}>
              <Text style={styles.snapshotLabel}>Current crowd</Text>
              <Text style={styles.snapshotValue}>{venue.currentVisitors}</Text>
            </View>

            <View style={styles.snapshotRow}>
              <Text style={styles.snapshotLabel}>Live popularity</Text>
              <Text style={styles.snapshotValue}>
                {Math.round(venue.popularityScore ?? 0)}
              </Text>
            </View>
          </View>

          <View style={styles.card}>
            <Text style={styles.sectionTitle}>Live interpretation</Text>
            <Text style={styles.reason}>
              {netFlow > 0
                ? "This venue is gaining momentum. More people are coming in than leaving."
                : netFlow < 0
                ? "This venue still has activity, but exits are currently outpacing arrivals."
                : "This venue is stable right now with balanced arrivals and exits."}
            </Text>
          </View>
        </ScrollView>
      </SafeAreaView>
    </>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#0b0b0f",
  },
  scrollContent: {
    padding: 20,
    paddingBottom: 36,
  },
  eyebrow: {
    color: "#f97316",
    fontSize: 12,
    fontWeight: "800",
    letterSpacing: 1.1,
    marginBottom: 6,
  },
  title: {
    color: "white",
    fontSize: 30,
    fontWeight: "800",
    marginBottom: 6,
  },
  meta: {
    color: "#a1a1aa",
    marginBottom: 16,
    fontSize: 14,
  },
  statusBox: {
    backgroundColor: "#18181b",
    padding: 12,
    borderRadius: 14,
    marginBottom: 14,
  },
  statusText: {
    color: "#d4d4d8",
    fontWeight: "500",
  },
  heroCard: {
    backgroundColor: "#18181b",
    padding: 18,
    borderRadius: 20,
    marginBottom: 14,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.05)",
  },
  heroTopRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 16,
  },
  heroBadgesRow: {
    flexDirection: "row",
    alignItems: "center",
    flexShrink: 1,
    paddingRight: 12,
  },
  rankBadge: {
    backgroundColor: "#27272a",
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 999,
    marginRight: 8,
  },
  rankBadgeText: {
    color: "#e4e4e7",
    fontWeight: "800",
    fontSize: 13,
  },
  trendPill: {
    backgroundColor: "rgba(249,115,22,0.14)",
    borderWidth: 1,
    borderColor: "rgba(249,115,22,0.28)",
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 999,
  },
  trendPillText: {
    color: "#fdba74",
    fontWeight: "800",
    fontSize: 13,
  },
  liveScore: {
    color: "#71717a",
    fontSize: 12,
    fontWeight: "700",
  },
  heroNumber: {
    color: "white",
    fontSize: 44,
    fontWeight: "800",
    marginBottom: 4,
  },
  heroLabel: {
    color: "#a1a1aa",
    fontSize: 14,
    marginBottom: 14,
  },
  heroReason: {
    color: "#e4e4e7",
    fontSize: 16,
    fontWeight: "600",
    lineHeight: 22,
  },
  topSpotText: {
    color: "#f97316",
    fontSize: 13,
    fontWeight: "700",
    marginTop: 10,
  },
  metricsRow: {
    flexDirection: "row",
    gap: 12,
    marginBottom: 14,
  },
  metricCard: {
    flex: 1,
    backgroundColor: "#18181b",
    padding: 16,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.05)",
  },
  metricValue: {
    color: "white",
    fontSize: 28,
    fontWeight: "800",
    marginBottom: 4,
  },
  metricLabel: {
    color: "#e4e4e7",
    fontSize: 13,
    fontWeight: "700",
    textTransform: "uppercase",
    letterSpacing: 0.5,
  },
  metricSubtext: {
    color: "#71717a",
    marginTop: 6,
    fontSize: 12,
  },
  card: {
    backgroundColor: "#18181b",
    padding: 16,
    borderRadius: 18,
    marginBottom: 14,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.05)",
  },
  sectionTitle: {
    color: "#d4d4d8",
    fontWeight: "700",
    marginBottom: 10,
    fontSize: 14,
    textTransform: "uppercase",
    letterSpacing: 0.6,
  },
  statusBadge: {
    color: "white",
    fontSize: 24,
    fontWeight: "800",
    marginBottom: 8,
  },
  reason: {
    color: "#e4e4e7",
    lineHeight: 22,
    fontSize: 15,
  },
  snapshotRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: "rgba(255,255,255,0.06)",
  },
  snapshotLabel: {
    color: "#a1a1aa",
    fontSize: 14,
  },
  snapshotValue: {
    color: "white",
    fontSize: 18,
    fontWeight: "800",
  },
  positiveText: {
    color: "#86efac",
  },
  negativeText: {
    color: "#fca5a5",
  },
  neutralText: {
    color: "#d4d4d8",
  },
});