import { Image, StyleSheet, Text, View } from 'react-native';
import { siteArt } from '../data/buildingArt';
import { paidShare, type BuildPlan, type CostLine } from '../game/build';
import { useKidsStore } from '../store/kidsStore';
import { colors, fonts } from '../theme/theme';
import { CostIcon } from './CostRow';
import { amountSize, nameSize, useFieldScale } from './label';

type SquareProps = {
  x: number;
  y: number;
  /** Side in px. */
  size: number;
  title?: string;
  /** 0 to 1, how high the fill stands. */
  share?: number;
  /** The hero is standing on it. */
  active?: boolean;
  /** Worth walking to now. */
  bright?: boolean;
  dim?: boolean;
  children?: React.ReactNode;
};

/** A square marked out on the ground that fills from the bottom up. */
function Square({ x, y, size, title, share = 0, active, bright, dim, children }: SquareProps) {
  const scale = useFieldScale();
  // An ending scene shows the camp without its squares.
  if (useKidsStore((state) => state.scene)) return null;
  return (
    <View
      style={[
        styles.hold,
        { left: `${x}%`, top: `${y}%`, width: size, height: size, marginLeft: -size / 2, marginTop: -size / 2 },
        dim && styles.dim,
        active && styles.lift,
      ]}
    >
      <View style={[styles.square, bright && styles.bright, active && styles.active]}>
        <View style={[styles.fill, { height: `${share * 100}%` }]} />
        {children}
      </View>
      {title ? (
        <View style={[styles.tag, bright && styles.tagBright]}>
          <Text style={[styles.tagText, nameSize(11, scale)]} numberOfLines={1}>
            {title}
          </Text>
        </View>
      ) : null}
    </View>
  );
}

/** Under this many px, two amounts don't fit side by side. */
const ROW_MIN = 84;

type Props = { plan: BuildPlan; x: number; y: number; size: number; active: boolean };

/** Pays for a building: stand on it and the wood and coins still missing count down to nothing. */
export function FillPad({ plan, x, y, size, active }: Props) {
  const empty = plan.level === 0;
  const locked = plan.status === 'locked';
  const roomy = empty && size >= ROW_MIN;
  return (
    <Square
      x={x}
      y={y}
      size={size}
      // Next to a building, its own name tag sits right above the square.
      title={empty ? plan.short : undefined}
      share={paidShare(plan)}
      active={active && !locked}
      bright={plan.status === 'ready'}
      dim={locked}
    >
      {empty && (roomy || locked) ? (
        <Image source={siteArt(plan.site, 1)} style={[styles.ghost, { width: size * 0.62, height: size * 0.5 }]} resizeMode="contain" />
      ) : null}
      {locked ? (
        <Text style={[styles.lock, !empty && styles.lockSmall]}>{empty ? `🔒 ${plan.lock}` : `🔒\n${plan.lock}`}</Text>
      ) : (
        <View style={roomy ? styles.row : styles.column}>
          <Amounts plan={plan} />
        </View>
      )}
    </Square>
  );
}

/** What is still missing, counting down as the square fills. */
function Amounts({ plan }: { plan: Pick<BuildPlan, 'name' | 'cost'> }) {
  const scale = useFieldScale();
  return plan.cost.map((line) => (
    <View
      key={line.kind}
      style={styles.bit}
      accessible
      accessibilityLabel={`${plan.name}: ${line.need - line.paid} ${line.kind} to go`}
    >
      <CostIcon kind={line.kind} size={13} />
      <Text style={[styles.amount, amountSize(19, 23, scale)]}>{line.paid >= line.need ? '✓' : line.need - line.paid}</Text>
    </View>
  ));
}

/** The square of a place out in the woods, such as the fence of the vegetable patch. */
export function SpotPad({ name, cost, x, y, size, active, ready }: { name: string; cost: CostLine[]; x: number; y: number; size: number; active: boolean; ready: boolean }) {
  return (
    <Square x={x} y={y} size={size} title={name} share={paidShare({ cost })} active={active} bright={ready}>
      <View style={styles.column}>
        <Amounts plan={{ name, cost }} />
      </View>
    </Square>
  );
}

/** The same amounts over the hero's head, since they stand on top of the ones on the ground. */
export function PayTag({ plan }: { plan: Pick<BuildPlan, 'name' | 'cost'> }) {
  return (
    <View style={styles.payHold}>
      <View style={styles.payTag}>
        <Amounts plan={plan} />
      </View>
    </View>
  );
}

/** Stand here and everything on your back goes into the Storage Hall. */
export function HallPad({ x, y, size, active, carrying }: { x: number; y: number; size: number; active: boolean; carrying: boolean }) {
  const scale = useFieldScale();
  return (
    <Square x={x} y={y} size={size} active={active} bright={carrying}>
      <Text style={{ fontSize: size * 0.34 }}>📦</Text>
      <Text style={[styles.store, amountSize(14, 17, scale)]}>Store</Text>
    </Square>
  );
}

const styles = StyleSheet.create({
  hold: { position: 'absolute', alignItems: 'center' },
  dim: { opacity: 0.72 },
  lift: { transform: [{ scale: 1.07 }] },
  square: {
    width: '100%',
    height: '100%',
    borderRadius: 12,
    borderWidth: 3,
    borderColor: colors.cream,
    backgroundColor: 'rgba(43, 58, 66, 0.5)',
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  bright: { borderColor: colors.gold },
  active: { borderColor: colors.white, borderWidth: 4 },
  fill: { position: 'absolute', left: 0, right: 0, bottom: 0, backgroundColor: colors.meadowDeep },
  ghost: { opacity: 0.6 },
  row: { flexDirection: 'row', gap: 8 },
  column: { gap: 2 },
  bit: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  amount: { minWidth: 18, fontFamily: fonts.display, fontSize: 19, lineHeight: 23, color: colors.white },
  payHold: { position: 'absolute', left: -60, right: -60, bottom: '104%', alignItems: 'center', zIndex: 3 },
  payTag: {
    flexDirection: 'row',
    gap: 10,
    backgroundColor: colors.ink,
    borderWidth: 2,
    borderColor: colors.cream,
    borderRadius: 14,
    paddingHorizontal: 12,
    paddingVertical: 2,
  },
  store: { fontFamily: fonts.displaySemi, fontSize: 14, lineHeight: 17, color: colors.white },
  lock: { fontFamily: fonts.bodyBold, fontSize: 13, lineHeight: 17, color: colors.white, textAlign: 'center', paddingHorizontal: 4 },
  lockSmall: { fontSize: 12, lineHeight: 16, paddingHorizontal: 0 },
  tag: {
    position: 'absolute',
    top: -9,
    backgroundColor: colors.cream,
    borderRadius: 9,
    paddingHorizontal: 7,
    paddingVertical: 1,
  },
  tagBright: { backgroundColor: colors.gold },
  tagText: { fontFamily: fonts.bodyBold, fontSize: 11, color: colors.ink },
});
