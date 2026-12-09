import React, { JSX, useEffect, useState } from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { GestureDetector, usePanGesture } from 'react-native-gesture-handler';
import Animated, {
    SharedValue,
    useAnimatedReaction,
    useAnimatedStyle,
    useSharedValue,
    withTiming,
} from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';
import { AddressItem } from './searchCard';

// 한 줄 높이(간격 포함). 모든 줄이 같은 높이여야 드래그 위치 계산이 맞음
const ROW_HEIGHT = 64;
const ROW_GAP = 8;

type Positions = Record<string, number>;

const toPositions = (items: AddressItem[]): Positions =>
    Object.fromEntries(items.map((item, index) => [item.id, index]));

interface ReorderListProps {
    items: AddressItem[];
    onReorder: (orderedIds: string[]) => void;
}

/**
 * 순서 편집 모드 리스트
 * 각 줄 왼쪽 손잡이(≡)를 잡고 위아래로 끌어서 순서를 바꾼다.
 * 손을 떼는 순간 onReorder(id 배열)로 결과를 넘긴다.
 */
export function ReorderList({ items, onReorder }: ReorderListProps): JSX.Element {
    const positions = useSharedValue<Positions>(toPositions(items));

    // 목록이 바뀌면(드래그 완료 후 반영, 추가/삭제) 위치 맵을 다시 맞춤
    const orderKey = items.map((item) => item.id).join('|');
    useEffect(() => {
        positions.value = toPositions(items);
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [orderKey]);

    const handleDrop = (finalPositions: Positions) => {
        const orderedIds = Object.keys(finalPositions).sort(
            (a, b) => finalPositions[a] - finalPositions[b]
        );
        const changed = orderedIds.some((id, index) => items[index]?.id !== id);
        if (changed) onReorder(orderedIds);
    };

    return (
        <View style={{ height: items.length * ROW_HEIGHT }}>
            {items.map((item, index) => (
                <ReorderRow
                    key={item.id}
                    item={item}
                    initialIndex={index}
                    count={items.length}
                    positions={positions}
                    onDrop={handleDrop}
                />
            ))}
        </View>
    );
}

interface ReorderRowProps {
    item: AddressItem;
    initialIndex: number;
    count: number;
    positions: SharedValue<Positions>;
    onDrop: (finalPositions: Positions) => void;
}

function ReorderRow({ item, initialIndex, count, positions, onDrop }: ReorderRowProps): JSX.Element {
    const top = useSharedValue(initialIndex * ROW_HEIGHT);
    const startTop = useSharedValue(0);
    const isDragging = useSharedValue(false);
    const [displayOrder, setDisplayOrder] = useState(initialIndex + 1);
    const [dragging, setDragging] = useState(false);

    // 다른 줄이 움직여서 내 자리가 바뀌면 부드럽게 이동 + 번호 갱신
    useAnimatedReaction(
        () => positions.value[item.id],
        (current, previous) => {
            if (current === undefined || current === previous) return;
            if (!isDragging.value) {
                top.value = withTiming(current * ROW_HEIGHT, { duration: 180 });
            }
            scheduleOnRN(setDisplayOrder, current + 1);
        }
    );

    const pan = usePanGesture({
        minDistance: 0,
        onActivate: () => {
            'worklet';
            isDragging.value = true;
            startTop.value = top.value;
            scheduleOnRN(setDragging, true);
        },
        onUpdate: (event) => {
            'worklet';
            const maxTop = (count - 1) * ROW_HEIGHT;
            const nextTop = Math.min(Math.max(startTop.value + event.translationY, 0), maxTop);
            top.value = nextTop;

            const from = positions.value[item.id];
            const to = Math.min(Math.max(Math.round(nextTop / ROW_HEIGHT), 0), count - 1);
            if (from === undefined || from === to) return;

            // 내가 지나간 자리의 줄들을 한 칸씩 밀어냄
            const next: Positions = {};
            for (const id in positions.value) {
                const pos = positions.value[id];
                if (id === item.id) next[id] = to;
                else if (from < to && pos > from && pos <= to) next[id] = pos - 1;
                else if (from > to && pos < from && pos >= to) next[id] = pos + 1;
                else next[id] = pos;
            }
            positions.value = next;
        },
        onFinalize: () => {
            'worklet';
            if (!isDragging.value) return;
            isDragging.value = false;
            const finalIndex = positions.value[item.id] ?? initialIndex;
            top.value = withTiming(finalIndex * ROW_HEIGHT, { duration: 150 });
            scheduleOnRN(setDragging, false);
            scheduleOnRN(onDrop, positions.value);
        },
    });

    const animatedStyle = useAnimatedStyle(() => ({
        top: top.value,
        zIndex: isDragging.value ? 10 : 0,
        transform: [{ scale: isDragging.value ? 1.02 : 1 }],
    }));

    return (
        <Animated.View style={[rowStyles.row, dragging && rowStyles.rowDragging, animatedStyle]}>
            <GestureDetector gesture={pan}>
                <View style={rowStyles.handle} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
                    <Text style={rowStyles.handleText}>≡</Text>
                </View>
            </GestureDetector>

            <View style={[rowStyles.orderBadge, item.isWayPoint && rowStyles.orderBadgeWayPoint]}>
                <Text style={rowStyles.orderBadgeText}>{displayOrder}</Text>
            </View>

            <View style={rowStyles.textGroup}>
                <Text style={rowStyles.title} numberOfLines={1}>
                    {item.isWayPoint ? '[경유] ' : ''}
                    {item.title}
                </Text>
                <Text style={rowStyles.address} numberOfLines={1}>
                    {item.roadAddress}
                </Text>
            </View>
        </Animated.View>
    );
}

const rowStyles = StyleSheet.create({
    row: {
        position: 'absolute',
        left: 0,
        right: 0,
        height: ROW_HEIGHT - ROW_GAP,
        flexDirection: 'row',
        alignItems: 'center',
        backgroundColor: '#FFFFFF',
        borderRadius: 12,
        borderWidth: 1,
        borderColor: '#E2E8F0',
        paddingRight: 12,
    },
    rowDragging: {
        backgroundColor: '#F5F9FF',
        borderColor: '#2563EB',
        borderWidth: 1.5,
        shadowColor: '#2563EB',
        shadowOpacity: 0.18,
        shadowRadius: 12,
        shadowOffset: { width: 0, height: 4 },
        elevation: 8,
    },
    handle: {
        width: 44,
        height: '100%',
        justifyContent: 'center',
        alignItems: 'center',
    },
    handleText: {
        fontSize: 22,
        fontWeight: '700',
        color: '#94A3B8',
    },
    orderBadge: {
        width: 22,
        height: 22,
        borderRadius: 11,
        backgroundColor: '#2563EB',
        justifyContent: 'center',
        alignItems: 'center',
        marginRight: 10,
    },
    orderBadgeWayPoint: {
        backgroundColor: '#60A5FA',
    },
    orderBadgeText: {
        color: '#FFFFFF',
        fontSize: 11,
        fontWeight: '800',
    },
    textGroup: {
        flex: 1,
    },
    title: {
        fontSize: 14,
        fontWeight: '800',
        color: '#0F172A',
    },
    address: {
        fontSize: 12,
        color: '#64748B',
        marginTop: 2,
    },
});
