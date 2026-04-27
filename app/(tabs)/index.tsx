import React, { memo, useEffect, useRef, useState } from "react";
import { Redirect, router } from "expo-router";
import {
  ActivityIndicator,
  Animated,
  AppState,
  AppStateStatus,
  FlatList,
  LayoutAnimation,
  Platform,
  Pressable,
  SafeAreaView,
  StyleSheet,
  Text,
  UIManager,
  View,
} from "react-native";
import * as Location from "expo-location";
import { useAuth } from "../../lib/auth";

const API_BASE_URL =
  "https://ym00h17di4.execute-api.us-east-1.amazonaws.com/default";

const PING_INTERVAL_MS = 60 * 1000;
const RANKINGS_REFRESH_MS = 10 * 1000;

if (
  Platform.OS === "android" &&
  UIManager.setLayoutAnimationEnabledExperimental
) {
  UIManager.setLayoutAnimationEnabledExperimental(true);
}

type Venue = {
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

type CurrentVenue = {
  venueId: string;
  name: string;
  city?: string;
  neighborhood?: string;
  insideCount?: number;
  totalPingsChecked?: number;
};

type RankMove = {
  text: string;
  color: string;
};

function getTrendMeta(venue: Venue) {
  const netFlow = (venue.entries15m ?? 0) - (venue.exits15m ?? 0);

  if (
    netFlow >= 12 ||
    ((venue.entries15m ?? 0) >= 18 && (venue.currentVisitors ?? 0) >= 20)
  ) {
    return {
      label: "Blowing Up",
      emoji: "🔥",
    };
  }

  if (netFlow >= 5 || (venue.entries15m ?? 0) >= 10) {
    return {
      label: "Picking Up",
      emoji: "📈",
    };
  }

  if (
    netFlow <= -6 ||
    ((venue.exits15m ?? 0) > (venue.entries15m ?? 0) &&
      (venue.currentVisitors ?? 0) < 10)
  ) {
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

function getWhyItsHot(venue: Venue) {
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

type VenueCardProps = {
  item: Venue;
  index: number;
  rankMove: RankMove;
};

const VenueCard = memo(function VenueCard({
  item,
  index,
  rankMove,
}: VenueCardProps) {
  const trend = getTrendMeta(item);
  const whyItsHot = getWhyItsHot(item);

  const scaleAnim = useRef(new Animated.Value(1)).current;
  const translateYAnim = useRef(new Animated.Value(0)).current;
  const flashOpacityAnim = useRef(new Animated.Value(0)).current;
  const moveTextScaleAnim = useRef(new Animated.Value(1)).current;

  const isAnimatedMove = rankMove.text !== "—" && rankMove.text !== "New";

  const flashColor =
    rankMove.text.startsWith("↑")
      ? "rgba(34,197,94,0.18)"
      : rankMove.text.startsWith("↓")
      ? "rgba(239,68,68,0.16)"
      : "rgba(125,211,252,0.16)";

  useEffect(() => {
    if (rankMove.text === "—") return;

    const moveDirection = rankMove.text.startsWith("↑")
      ? -6
      : rankMove.text.startsWith("↓")
      ? 4
      : -3;

    scaleAnim.setValue(1);
    translateYAnim.setValue(0);
    flashOpacityAnim.setValue(0);
    moveTextScaleAnim.setValue(1);

    Animated.parallel([
      Animated.sequence([
        Animated.timing(scaleAnim, {
          toValue: 1.035,
          duration: 130,
          useNativeDriver: true,
        }),
        Animated.spring(scaleAnim, {
          toValue: 1,
          friction: 6,
          tension: 120,
          useNativeDriver: true,
        }),
      ]),
      Animated.sequence([
        Animated.timing(translateYAnim, {
          toValue: moveDirection,
          duration: 130,
          useNativeDriver: true,
        }),
        Animated.spring(translateYAnim, {
          toValue: 0,
          friction: 7,
          tension: 120,
          useNativeDriver: true,
        }),
      ]),
      Animated.sequence([
        Animated.timing(flashOpacityAnim, {
          toValue: 1,
          duration: 120,
          useNativeDriver: true,
        }),
        Animated.timing(flashOpacityAnim, {
          toValue: 0,
          duration: 520,
          useNativeDriver: true,
        }),
      ]),
      Animated.sequence([
        Animated.timing(moveTextScaleAnim, {
          toValue: 1.18,
          duration: 120,
          useNativeDriver: true,
        }),
        Animated.spring(moveTextScaleAnim, {
          toValue: 1,
          friction: 5,
          tension: 130,
          useNativeDriver: true,
        }),
      ]),
    ]).start();
  }, [flashOpacityAnim, moveTextScaleAnim, rankMove.text, scaleAnim, translateYAnim]);

  return (
    <Animated.View
      style={[
        styles.cardShell,
        {
          transform: [{ scale: scaleAnim }, { translateY: translateYAnim }],
        },
      ]}
    >
      <Pressable
        style={styles.card}
        onPress={() =>
          router.push({
            pathname: "/venue/[id]",
            params: {
              id: item.venueId,
              venueName: item.venueName,
              rank: String(index + 1),
              neighborhood: item.neighborhood ?? "",
              distanceMeters: String(item.distanceMeters ?? 0),
              currentVisitors: String(item.currentVisitors ?? 0),
              entries15m: String(item.entries15m ?? 0),
              exits15m: String(item.exits15m ?? 0),
              popularityScore: String(item.popularityScore ?? 0),
              updatedAt: item.updatedAt ?? "",
            },
          })
        }
      >
        <Animated.View
          pointerEvents="none"
          style={[
            styles.cardFlashOverlay,
            {
              opacity: flashOpacityAnim,
              backgroundColor: flashColor,
            },
          ]}
        />

        <View style={styles.cardTopRow}>
          <View style={styles.rankBadge}>
            <Text style={styles.rankBadgeText}>#{index + 1}</Text>
          </View>

          <View style={styles.trendPill}>
            <Text style={styles.trendPillText}>
              {trend.emoji} {trend.label}
            </Text>
          </View>
        </View>

        <Text style={styles.name}>{item.venueName}</Text>

        <Text style={styles.whyItsHot} numberOfLines={1}>
          {whyItsHot}
        </Text>

        <Text style={styles.meta}>
          {item.neighborhood || "Unknown"} • {formatDistance(item.distanceMeters)}
        </Text>

        <View style={styles.metricsRow}>
          <View style={styles.metricBlock}>
            <Text style={styles.metricValue}>{item.currentVisitors}</Text>
            <Text style={styles.metricLabel}>here now</Text>
          </View>

          <View style={styles.metricDivider} />

          <View style={styles.metricBlock}>
            <Text style={styles.metricValue}>+{item.entries15m}</Text>
            <Text style={styles.metricLabel}>arrivals</Text>
          </View>

          <View style={styles.metricDivider} />

          <View style={styles.metricBlock}>
            <Animated.Text
              style={[
                styles.metricValue,
                styles.rankMoveValue,
                { color: rankMove.color, transform: [{ scale: moveTextScaleAnim }] },
                isAnimatedMove && styles.rankMoveStrong,
              ]}
            >
              {rankMove.text}
            </Animated.Text>
            <Text style={styles.metricLabel}>rank move</Text>
          </View>
        </View>

        <View style={styles.cardFooter}>
          <Text style={styles.scoreText}>
            Live score: {Math.round(item.popularityScore ?? 0)}
          </Text>
          <Text style={styles.tapText}>Tap for live details</Text>
        </View>
      </Pressable>
    </Animated.View>
  );
});

export default function HomeScreen() {
  const { session, loading: authLoading, signOut } = useAuth();

  const [venues, setVenues] = useState<Venue[]>([]);
  const [loading, setLoading] = useState(true);
  const [locationText, setLocationText] = useState("Loading location...");
  const [currentVenue, setCurrentVenue] = useState<CurrentVenue | null>(null);
  const [statusText, setStatusText] = useState("Starting live updates...");
  const [previousRanks, setPreviousRanks] = useState<Record<string, number>>(
    {}
  );
  const [rankMoves, setRankMoves] = useState<Record<string, RankMove>>({});

  const userId = session?.user?.id ?? null;

  const appState = useRef<AppStateStatus>(AppState.currentState);
  const pingIntervalRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const rankingsIntervalRef = useRef<ReturnType<typeof setInterval> | null>(
    null
  );
  const locationRef = useRef<{ lat: number; lng: number } | null>(null);
  const latestRanksRef = useRef<Record<string, number>>({});
  const latestRankMovesRef = useRef<Record<string, RankMove>>({});
  const mountedRef = useRef(true);

  const updateVenuesWithAnimation = (nextVenues: Venue[]) => {
    const previousRankMap = latestRanksRef.current;
    const previousMoveMap = latestRankMovesRef.current;

    const nextRankMap: Record<string, number> = {};
    const nextMoveMap: Record<string, RankMove> = { ...previousMoveMap };

    nextVenues.forEach((venue, index) => {
      nextRankMap[venue.venueId] = index;

      const previousRank = previousRankMap[venue.venueId];

      if (previousRank === undefined) {
        nextMoveMap[venue.venueId] = {
          text: "New",
          color: "#7dd3fc",
        };
        return;
      }

      if (index < previousRank) {
        nextMoveMap[venue.venueId] = {
          text: `↑ ${previousRank - index}`,
          color: "#86efac",
        };
        return;
      }

      if (index > previousRank) {
        nextMoveMap[venue.venueId] = {
          text: `↓ ${index - previousRank}`,
          color: "#fca5a5",
        };
        return;
      }

      if (!nextMoveMap[venue.venueId]) {
        nextMoveMap[venue.venueId] = {
          text: "—",
          color: "#a1a1aa",
        };
      }
    });

    LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
    setPreviousRanks(previousRankMap);
    setRankMoves(nextMoveMap);
    setVenues(nextVenues);

    latestRanksRef.current = nextRankMap;
    latestRankMovesRef.current = nextMoveMap;
  };

  const getFreshLocation = async () => {
    const permission = await Location.requestForegroundPermissionsAsync();

    if (permission.status !== "granted") {
      throw new Error("Location permission denied");
    }

    const position = await Location.getCurrentPositionAsync({
      accuracy: Location.Accuracy.Balanced,
    });

    const lat = position.coords.latitude;
    const lng = position.coords.longitude;
    const accuracy = position.coords.accuracy ?? 10;

    locationRef.current = { lat, lng };

    if (mountedRef.current) {
      setLocationText("Live near you");
    }

    return { lat, lng, accuracy };
  };

  const sendLocationPing = async () => {
    if (!userId) return;

    try {
      const { lat, lng, accuracy } = await getFreshLocation();

      const response = await fetch(`${API_BASE_URL}/location-ping`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          userId,
          lat,
          lng,
          accuracy,
        }),
      });

      const data = await response.json();

      console.log("LOCATION PING RESPONSE", data);

      if (!response.ok || !data?.ok) {
        throw new Error(data?.message || "Ping failed");
      }

      if (!mountedRef.current) return;

      setCurrentVenue(data.insideVenue ? data.venue : null);
      setStatusText(
        data.insideVenue
          ? `You’re at ${data.venue?.name ?? "a venue"}`
          : "Watching venue activity near you"
      );
    } catch (error: any) {
      console.log("PING ERROR:", error);

      if (!mountedRef.current) return;

      setCurrentVenue(null);
      setStatusText("Location unavailable. Showing trending venues instead.");
    }
  };

  const loadGlobalHotVenues = async () => {
    try {
      const response = await fetch(`${API_BASE_URL}/get-hot-venues`);
      const data = await response.json();

      console.log("GET HOT VENUES RESPONSE", data);

      if (!response.ok || !data?.ok) {
        throw new Error(data?.message || "Global venues failed");
      }

      const nextVenues = Array.isArray(data.venues) ? data.venues : [];

      if (!mountedRef.current) return;

      updateVenuesWithAnimation(nextVenues);
      setStatusText(`${nextVenues.length} trending spots right now`);
    } catch (error: any) {
      console.log("LOAD GLOBAL HOT VENUES ERROR", error);

      if (!mountedRef.current) return;

      setStatusText(`Global venues error: ${error?.message || "Unknown error"}`);
      setVenues([]);
    }
  };

  const loadNearbyHotVenues = async () => {
    try {
      if (!locationRef.current) {
        await getFreshLocation();
      }

      if (!locationRef.current) {
        throw new Error("No location available");
      }

      const { lat, lng } = locationRef.current;

      const response = await fetch(
        `${API_BASE_URL}/nearby-hot-venues?lat=${encodeURIComponent(
          lat
        )}&lng=${encodeURIComponent(lng)}&limit=10&maxDistanceMeters=50000`
      );

      const data = await response.json();

      console.log("NEARBY RESPONSE", data);

      if (!response.ok || !data?.ok) {
        throw new Error(data?.message || "Nearby venues failed");
      }

      const nextVenues = Array.isArray(data.venues) ? data.venues : [];

      if (!mountedRef.current) return;

      if (nextVenues.length > 0) {
        updateVenuesWithAnimation(nextVenues);
        setStatusText(`${nextVenues.length} spots trending near you`);
        return;
      }

      await loadGlobalHotVenues();
    } catch (error) {
      console.log("NEARBY ERROR:", error);

      if (mountedRef.current) {
        setStatusText("Location unavailable. Showing trending venues instead.");
      }

      await loadGlobalHotVenues();
    }
  };

  const refreshRankings = async () => {
    try {
      await loadNearbyHotVenues();
    } catch (error) {
      console.log("RANKINGS REFRESH ERROR:", error);
    }
  };

  const startLiveLoops = () => {
    if (pingIntervalRef.current) clearInterval(pingIntervalRef.current);
    if (rankingsIntervalRef.current) clearInterval(rankingsIntervalRef.current);

    pingIntervalRef.current = setInterval(() => {
      if (appState.current === "active") {
        sendLocationPing();
      }
    }, PING_INTERVAL_MS);

    rankingsIntervalRef.current = setInterval(() => {
      if (appState.current === "active") {
        refreshRankings();
      }
    }, RANKINGS_REFRESH_MS);
  };

  const stopLiveLoops = () => {
    if (pingIntervalRef.current) {
      clearInterval(pingIntervalRef.current);
      pingIntervalRef.current = null;
    }

    if (rankingsIntervalRef.current) {
      clearInterval(rankingsIntervalRef.current);
      rankingsIntervalRef.current = null;
    }
  };

  useEffect(() => {
    if (!userId) return;

    mountedRef.current = true;

    const init = async () => {
      try {
        setLoading(true);

        await loadNearbyHotVenues();

        try {
          await sendLocationPing();
        } catch (error) {
          console.log("INITIAL PING SKIPPED", error);
        }

        startLiveLoops();
      } catch (error: any) {
        console.log("INIT ERROR", error);
        setStatusText(`Init error: ${error?.message || "Unknown error"}`);
      } finally {
        if (mountedRef.current) {
          setLoading(false);
        }
      }
    };

    init();

    const subscription = AppState.addEventListener("change", (nextState) => {
      appState.current = nextState;

      if (nextState === "active") {
        loadNearbyHotVenues();
        sendLocationPing().catch((error) =>
          console.log("FOREGROUND PING SKIPPED", error)
        );
        startLiveLoops();
      } else {
        stopLiveLoops();
      }
    });

    return () => {
      mountedRef.current = false;
      stopLiveLoops();
      subscription.remove();
    };
  }, [userId]);

  if (authLoading) {
    return (
      <SafeAreaView style={styles.loadingContainer}>
        <ActivityIndicator size="large" />
      </SafeAreaView>
    );
  }

  if (!session) {
    return <Redirect href="/sign-in" />;
  }

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.topBar}>
        <View style={styles.topBarTextWrap}>
          <Text style={styles.eyebrow}>LIVE RIGHT NOW</Text>
          <Text style={styles.title}>What’s Hot</Text>
          <Text style={styles.subtitle}>{locationText}</Text>
        </View>

        <Pressable style={styles.signOutButton} onPress={signOut}>
          <Text style={styles.signOutText}>Sign out</Text>
        </Pressable>
      </View>

      {currentVenue ? (
        <Text style={styles.currentVenue}>📍 You’re at {currentVenue.name}</Text>
      ) : (
        <Text style={styles.currentVenueMuted}>
          📍 Not inside a venue right now
        </Text>
      )}

      <View style={styles.statusBox}>
        <Text style={styles.statusText}>{statusText}</Text>
      </View>

      {loading ? (
        <ActivityIndicator size="large" style={{ marginVertical: 20 }} />
      ) : null}

      <FlatList
        data={venues}
        keyExtractor={(item) => item.venueId}
        contentContainerStyle={styles.listContent}
        renderItem={({ item, index }) => {
          const previousRank = previousRanks[item.venueId];

          const rankMove = rankMoves[item.venueId] ?? {
            text: previousRank === undefined ? "New" : "—",
            color: previousRank === undefined ? "#7dd3fc" : "#a1a1aa",
          };

          return (
            <VenueCard
              item={item}
              index={index}
              rankMove={rankMove}
            />
          );
        }}
        ListEmptyComponent={
          !loading ? (
            <Text style={styles.emptyText}>No venues available right now.</Text>
          ) : null
        }
        showsVerticalScrollIndicator={false}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  loadingContainer: {
    flex: 1,
    backgroundColor: "#0b0b0f",
    justifyContent: "center",
  },
  container: {
    flex: 1,
    padding: 20,
    backgroundColor: "#0b0b0f",
  },
  topBar: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-start",
    marginBottom: 6,
  },
  topBarTextWrap: {
    flex: 1,
    paddingRight: 12,
  },
  eyebrow: {
    color: "#f97316",
    fontSize: 12,
    fontWeight: "800",
    letterSpacing: 1.1,
    marginBottom: 4,
  },
  title: {
    fontSize: 30,
    fontWeight: "800",
    color: "white",
  },
  subtitle: {
    color: "#a1a1aa",
    marginTop: 4,
    marginBottom: 8,
  },
  signOutButton: {
    backgroundColor: "#27272a",
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 10,
  },
  signOutText: {
    color: "white",
    fontWeight: "600",
  },
  currentVenue: {
    color: "#86efac",
    marginBottom: 10,
    fontWeight: "600",
  },
  currentVenueMuted: {
    color: "#9ca3af",
    marginBottom: 10,
    fontWeight: "600",
  },
  statusBox: {
    backgroundColor: "#18181b",
    padding: 12,
    borderRadius: 12,
    marginBottom: 15,
  },
  statusText: {
    color: "#d4d4d8",
  },
  listContent: {
    paddingBottom: 40,
  },
  cardShell: {
    marginBottom: 12,
  },
  card: {
    backgroundColor: "#18181b",
    padding: 16,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.05)",
    overflow: "hidden",
    position: "relative",
  },
  cardFlashOverlay: {
    ...StyleSheet.absoluteFillObject,
    borderRadius: 18,
  },
  cardTopRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  rankBadge: {
    backgroundColor: "#27272a",
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 999,
  },
  rankBadgeText: {
    color: "#e4e4e7",
    fontWeight: "800",
    fontSize: 14,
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
  name: {
    color: "white",
    fontSize: 24,
    fontWeight: "800",
    marginTop: 14,
  },
  whyItsHot: {
    color: "#e4e4e7",
    marginTop: 6,
    fontSize: 15,
    fontWeight: "500",
  },
  meta: {
    color: "#a1a1aa",
    marginTop: 8,
    marginBottom: 16,
  },
  metricsRow: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#111114",
    borderRadius: 16,
    paddingVertical: 14,
    paddingHorizontal: 8,
  },
  metricBlock: {
    flex: 1,
    alignItems: "center",
  },
  metricValue: {
    color: "white",
    fontSize: 22,
    fontWeight: "800",
    marginBottom: 4,
  },
  rankMoveValue: {
    minWidth: 52,
    textAlign: "center",
  },
  rankMoveStrong: {
    textShadowColor: "rgba(255,255,255,0.08)",
    textShadowOffset: { width: 0, height: 0 },
    textShadowRadius: 10,
  },
  metricLabel: {
    color: "#a1a1aa",
    fontSize: 11,
    fontWeight: "700",
    textTransform: "uppercase",
    letterSpacing: 0.6,
  },
  metricDivider: {
    width: 1,
    height: 30,
    backgroundColor: "rgba(161,161,170,0.18)",
  },
  cardFooter: {
    marginTop: 14,
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  scoreText: {
    color: "#71717a",
    fontSize: 12,
    fontWeight: "600",
  },
  tapText: {
    color: "#f97316",
    fontSize: 12,
    fontWeight: "700",
  },
  emptyText: {
    color: "#aaa",
    textAlign: "center",
    marginTop: 30,
  },
});