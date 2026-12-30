import React from "react";
import { AccessibilityInfo, type LayoutChangeEvent, PanResponder, StyleSheet, Text, View } from "react-native";
import Svg, { G, Path } from "react-native-svg";

import { Colors } from "@/constants/colors";
import { Space } from "@/constants/layout";
import { TextStyles } from "@/constants/typography";
import { AUTO_CHECK_IN_RADIUS_M } from "@/lib/autoCheckInModel";
import {
  BOARD,
  buildScene,
  COURT_HALF,
  COURT_HEIGHT,
  GAP,
  MAX_BLOCK,
  ringPoints,
} from "@/lib/geofenceTerrainModel";
import {
  clamp,
  depth,
  DRAG_YAW,
  easeOutCubic,
  fitPose,
  hexToRgb,
  mix,
  PITCH_TERRAIN,
  project,
  riseAt,
  rubber,
  shade,
  toPath,
  visibleFaces,
  YAW_LIMIT,
  YAW_TERRAIN,
} from "@/lib/terrainGeometry";

const H = 176;
const PADDING = 14;
const INTRO_MS = 1300;
const SCENE = buildScene();
const RING = ringPoints();
const LEVELS = [Colors.terrain0, Colors.terrain1, Colors.terrain2, Colors.terrain3, Colors.terrain4].map(hexToRgb);
const ACCENT = hexToRgb(Colors.accent);
const INSIDE = mix(LEVELS[0], ACCENT, 0.05);
const STREET = hexToRgb(Colors.background);

type View3d = { yaw: number; pitch: number; lift: number };
const REST: View3d = { yaw: YAW_TERRAIN, pitch: PITCH_TERRAIN, lift: 1 };

/**
 * The circle auto check-in watches (D48), drawn as a small block terrain in
 * the style of Kokonut UI's Activity Terrain: the court in the middle, the
 * 150 m circle around it in orange, low ground inside, blocks standing for
 * the streets outside. It tilts up from flat once (a wave rising out from
 * the court) and a sideways drag turns it, springing back. Drawn, not a map,
 * so it reads the same everywhere and costs nothing to show.
 */
export function GeofenceVisual({ courtName }: { courtName: string }) {
  const [width, setWidth] = React.useState(0);
  const [view, setView] = React.useState<View3d>({ yaw: 0, pitch: 0, lift: 0 });
  const viewRef = React.useRef(view);
  viewRef.current = view;
  const raf = React.useRef(0);
  const dragStart = React.useRef(0);

  const stop = () => {
    if (raf.current) cancelAnimationFrame(raf.current);
    raf.current = 0;
  };

  // Ease from where it is now to the resting view.
  const settle = React.useCallback((duration: number) => {
    stop();
    const from = viewRef.current;
    const started = Date.now();
    const step = () => {
      const t = clamp((Date.now() - started) / duration, 0, 1);
      const k = easeOutCubic(t);
      setView({
        yaw: from.yaw + (REST.yaw - from.yaw) * k,
        pitch: from.pitch + (REST.pitch - from.pitch) * k,
        lift: from.lift + (REST.lift - from.lift) * t,
      });
      raf.current = t < 1 ? requestAnimationFrame(step) : 0;
    };
    raf.current = requestAnimationFrame(step);
  }, []);

  React.useEffect(() => {
    let cancelled = false;
    void AccessibilityInfo.isReduceMotionEnabled().then((reduce) => {
      if (cancelled) return;
      if (reduce) setView(REST);
      else settle(INTRO_MS);
    });
    return () => {
      cancelled = true;
      stop();
    };
  }, [settle]);

  const pan = React.useMemo(
    () =>
      PanResponder.create({
        // Only sideways drags: vertical ones stay with the scroll view.
        onMoveShouldSetPanResponder: (_e, g) => Math.abs(g.dx) > 6 && Math.abs(g.dx) > Math.abs(g.dy) * 1.5,
        onPanResponderGrant: () => {
          stop();
          dragStart.current = viewRef.current.yaw;
        },
        onPanResponderMove: (_e, g) => {
          setView({ ...viewRef.current, lift: 1, yaw: rubber(dragStart.current + g.dx * DRAG_YAW, -YAW_LIMIT, YAW_LIMIT) });
        },
        onPanResponderRelease: () => settle(700),
        onPanResponderTerminate: () => settle(700),
      }),
    [settle],
  );

  const shapes = width > 0 ? drawScene(view, width) : null;

  return (
    <View
      accessibilityLabel={`A ${AUTO_CHECK_IN_RADIUS_M} metre circle around ${courtName}`}
      accessible
      style={styles.wrap}
    >
      <View
        onLayout={(e: LayoutChangeEvent) => setWidth(Math.round(e.nativeEvent.layout.width))}
        style={styles.canvas}
        {...pan.panHandlers}
      >
        {shapes ? (
          <Svg height={H} width={width}>
            {shapes}
          </Svg>
        ) : null}
      </View>
      <Text numberOfLines={1} style={styles.caption}>
        {`${AUTO_CHECK_IN_RADIUS_M} m around ${courtName}`}
      </Text>
    </View>
  );
}

function drawScene({ yaw, pitch, lift }: View3d, width: number) {
  const pose = fitPose(yaw, pitch, BOARD.halfW, BOARD.halfD, MAX_BLOCK, width, H, PADDING);
  const g = GAP / 2;
  const box = (x: number, z: number, h: number, rgb: typeof ACCENT, key: string) =>
    visibleFaces(pose, x - 0.5 + g, z - 0.5 + g, x + 0.5 - g, z + 0.5 - g, h).map((face, i) => {
      const fill = shade(rgb, face.tone);
      // A hairline in the same colour closes the seams between faces.
      return <Path d={toPath(face.points)} fill={fill} key={`${key}${i}`} stroke={fill} strokeWidth={0.6} />;
    });

  const byDepth = [...SCENE].sort((a, b) => depth(yaw, a.x, a.z) - depth(yaw, b.x, b.z));
  const ground = byDepth.filter((c) => c.kind !== "block");
  const blocks = byDepth.filter((c) => c.kind === "block");
  const ring = RING.map(([x, z]) => project(pose, x, 0.02, z));
  const ringOpacity = clamp(lift * 1.4 - 0.2, 0, 1);
  const courtH = COURT_HEIGHT * riseAt(lift, 0);
  const court = visibleFaces(pose, -COURT_HALF.x, -COURT_HALF.z, COURT_HALF.x, COURT_HALF.z, courtH);
  const mid = [project(pose, 0, courtH, -COURT_HALF.z), project(pose, 0, courtH, COURT_HALF.z)];

  return (
    <>
      <G>
        {ground.map((c) =>
          box(c.x, c.z, c.height * riseAt(lift, c.distance), c.kind === "inside" ? INSIDE : STREET, `g${c.x},${c.z}`),
        )}
      </G>
      <Path d={toPath(ring)} fill={Colors.accentDim} opacity={ringOpacity} />
      <Path
        d={toPath(ring)}
        fill="none"
        opacity={ringOpacity}
        stroke={Colors.accent}
        strokeDasharray="5 4"
        strokeWidth={1.5}
      />
      <G>
        {court.map((face, i) => (
          <Path
            d={toPath(face.points)}
            fill={shade(hexToRgb(Colors.surfaceHigh), face.tone)}
            key={`c${i}`}
            stroke={face.tone === 0 ? Colors.accent : Colors.surfaceHigh}
            strokeWidth={face.tone === 0 ? 1.2 : 0.6}
          />
        ))}
        <Path d={`M${mid[0][0]} ${mid[0][1]}L${mid[1][0]} ${mid[1][1]}`} stroke={Colors.accent} strokeWidth={0.9} />
      </G>
      <G>{blocks.map((c) => box(c.x, c.z, c.height * riseAt(lift, c.distance), LEVELS[c.level], `b${c.x},${c.z}`))}</G>
    </>
  );
}

const styles = StyleSheet.create({
  wrap: {
    alignItems: "center",
    gap: Space.xs,
    paddingBottom: Space.sm,
    borderRadius: 12,
    backgroundColor: Colors.surface,
    borderWidth: 1,
    borderColor: Colors.border,
    overflow: "hidden",
  },
  canvas: { alignSelf: "stretch", height: H },
  caption: { ...TextStyles.caption, color: Colors.textSecondary },
});
