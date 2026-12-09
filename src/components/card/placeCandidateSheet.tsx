import React, { JSX, useEffect, useState } from 'react';
import {
    ActivityIndicator,
    KeyboardAvoidingView,
    Modal,
    Platform,
    Pressable,
    ScrollView,
    StyleSheet,
    Text,
    TextInput,
    TouchableOpacity,
    View,
} from 'react-native';
import { KakaoPlaceDocument } from '../../module/address/kakaoapi';

/** 후보 1개 (정렬 근거 배지가 있으면 함께 표시) */
export type PlaceCandidate = KakaoPlaceDocument & { reasons?: string[] };

export interface PlaceCandidateSheetProps {
    visible: boolean;
    /** 시트를 열 때 검색창에 미리 채울 검색어 */
    initialKeyword: string;
    /** 보여줄 후보 목록 (카카오 키워드 검색 결과 형태) */
    candidates: PlaceCandidate[];
    /** 지금 카드에 선택되어 있는 장소의 카카오 id → "현재" 표시 */
    currentKakaoId?: string;
    isLoading?: boolean;
    /** 검색 버튼 / 키보드 완료 시 호출 */
    onSearch: (keyword: string) => void;
    /** 후보를 눌렀을 때 호출 */
    onSelect: (candidate: KakaoPlaceDocument) => void;
    onClose: () => void;
}

/**
 * 장소 다시 선택 바텀시트
 * 데이터는 전부 props로만 받는다. (검색/교체 로직은 바깥에서 연결)
 */
export function PlaceCandidateSheet(props: PlaceCandidateSheetProps): JSX.Element {
    const {
        visible,
        initialKeyword,
        candidates,
        currentKakaoId,
        isLoading = false,
        onSearch,
        onSelect,
        onClose,
    } = props;

    const [keyword, setKeyword] = useState(initialKeyword);

    // 시트가 열릴 때마다 원래 검색어로 초기화
    useEffect(() => {
        if (visible) setKeyword(initialKeyword);
    }, [visible, initialKeyword]);

    const handleSearch = () => {
        const trimmed = keyword.trim();
        if (!trimmed) return;
        onSearch(trimmed);
    };

    const getCategoryLabel = (place: KakaoPlaceDocument) => {
        if (place.category_group_name) return place.category_group_name;
        const parts = place.category_name?.split('>') ?? [];
        return parts.length > 0 ? parts[parts.length - 1].trim() : '';
    };

    return (
        <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
            <KeyboardAvoidingView
                style={sheetStyles.overlay}
                behavior={Platform.OS === 'ios' ? 'padding' : undefined}
            >
                {/* 바깥 어두운 영역 터치 시 닫기 */}
                <Pressable style={sheetStyles.backdrop} onPress={onClose} />

                <View style={sheetStyles.sheet}>
                    <View style={sheetStyles.grabber} />

                    <View style={sheetStyles.headerRow}>
                        <View>
                            <Text style={sheetStyles.title}>장소 다시 선택</Text>
                            <Text style={sheetStyles.subTitle}>찾던 장소가 아니면 후보 중에서 골라주세요</Text>
                        </View>
                        <TouchableOpacity
                            onPress={onClose}
                            style={sheetStyles.closeBtn}
                            hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
                        >
                            <Text style={sheetStyles.closeText}>✕</Text>
                        </TouchableOpacity>
                    </View>

                    {/* 검색창 */}
                    <View style={sheetStyles.searchRow}>
                        <TextInput
                            style={sheetStyles.searchInput}
                            value={keyword}
                            onChangeText={setKeyword}
                            placeholder="장소명이나 주소로 검색"
                            placeholderTextColor="#94A3B8"
                            returnKeyType="search"
                            onSubmitEditing={handleSearch}
                        />
                        <TouchableOpacity style={sheetStyles.searchBtn} onPress={handleSearch} activeOpacity={0.85}>
                            <Text style={sheetStyles.searchBtnText}>검색</Text>
                        </TouchableOpacity>
                    </View>

                    {/* 후보 목록 */}
                    <ScrollView
                        style={sheetStyles.list}
                        contentContainerStyle={sheetStyles.listContent}
                        keyboardShouldPersistTaps="handled"
                    >
                        {isLoading ? (
                            <View style={sheetStyles.stateBox}>
                                <ActivityIndicator color="#2563EB" />
                                <Text style={sheetStyles.stateText}>후보를 찾는 중...</Text>
                            </View>
                        ) : candidates.length === 0 ? (
                            <View style={sheetStyles.stateBox}>
                                <Text style={sheetStyles.stateText}>검색 결과가 없습니다.</Text>
                                <Text style={sheetStyles.stateSubText}>지점명이나 동네 이름을 붙여서 다시 검색해 보세요.</Text>
                            </View>
                        ) : (
                            candidates.map((place) => {
                                const isCurrent = place.id === currentKakaoId;
                                const category = getCategoryLabel(place);
                                return (
                                    <TouchableOpacity
                                        key={place.id}
                                        style={[sheetStyles.candidateRow, isCurrent && sheetStyles.candidateRowCurrent]}
                                        activeOpacity={0.75}
                                        disabled={isCurrent}
                                        onPress={() => onSelect(place)}
                                    >
                                        <View style={sheetStyles.candidateTop}>
                                            <Text style={sheetStyles.candidateName} numberOfLines={1}>
                                                {place.place_name}
                                            </Text>
                                            {isCurrent && (
                                                <View style={sheetStyles.currentBadge}>
                                                    <Text style={sheetStyles.currentBadgeText}>현재</Text>
                                                </View>
                                            )}
                                        </View>

                                        {(category !== '' || (place.reasons?.length ?? 0) > 0) && (
                                            <View style={sheetStyles.badgeRow}>
                                                {category !== '' && (
                                                    <View style={sheetStyles.categoryBadge}>
                                                        <Text style={sheetStyles.categoryText}>{category}</Text>
                                                    </View>
                                                )}
                                                {/* 정렬 근거: 동선 근처 / 지역명 일치 */}
                                                {place.reasons?.map((reason) => (
                                                    <View key={reason} style={sheetStyles.reasonBadge}>
                                                        <Text style={sheetStyles.reasonText}>{reason}</Text>
                                                    </View>
                                                ))}
                                            </View>
                                        )}

                                        <Text style={sheetStyles.candidateAddress} numberOfLines={1}>
                                            {place.road_address_name || place.address_name}
                                        </Text>
                                    </TouchableOpacity>
                                );
                            })
                        )}
                    </ScrollView>
                </View>
            </KeyboardAvoidingView>
        </Modal>
    );
}

const sheetStyles = StyleSheet.create({
    overlay: {
        flex: 1,
        justifyContent: 'flex-end',
    },
    backdrop: {
        position: 'absolute',
        top: 0,
        right: 0,
        bottom: 0,
        left: 0,
        backgroundColor: 'rgba(15, 23, 42, 0.45)',
    },
    sheet: {
        maxHeight: '78%',
        backgroundColor: '#FFFFFF',
        borderTopLeftRadius: 20,
        borderTopRightRadius: 20,
        paddingHorizontal: 18,
        paddingTop: 10,
        paddingBottom: 24,
    },
    grabber: {
        alignSelf: 'center',
        width: 40,
        height: 4,
        borderRadius: 2,
        backgroundColor: '#CBD5E1',
        marginBottom: 14,
    },
    headerRow: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'flex-start',
        marginBottom: 14,
    },
    title: {
        fontSize: 17,
        fontWeight: '800',
        color: '#0F172A',
    },
    subTitle: {
        fontSize: 12,
        color: '#64748B',
        marginTop: 3,
    },
    closeBtn: {
        width: 28,
        height: 28,
        borderRadius: 14,
        backgroundColor: '#F1F5F9',
        justifyContent: 'center',
        alignItems: 'center',
    },
    closeText: {
        fontSize: 13,
        fontWeight: '800',
        color: '#64748B',
    },
    searchRow: {
        flexDirection: 'row',
        gap: 8,
        marginBottom: 12,
    },
    searchInput: {
        flex: 1,
        height: 42,
        borderRadius: 10,
        borderWidth: 1,
        borderColor: '#CBD5E1',
        backgroundColor: '#F8FAFC',
        paddingHorizontal: 12,
        fontSize: 14,
        color: '#0F172A',
    },
    searchBtn: {
        height: 42,
        paddingHorizontal: 16,
        borderRadius: 10,
        backgroundColor: '#2563EB',
        justifyContent: 'center',
    },
    searchBtnText: {
        fontSize: 13,
        fontWeight: '800',
        color: '#FFFFFF',
    },
    list: {
        flexGrow: 0,
    },
    listContent: {
        gap: 8,
    },
    stateBox: {
        alignItems: 'center',
        paddingVertical: 28,
        gap: 6,
    },
    stateText: {
        fontSize: 13,
        fontWeight: '700',
        color: '#475569',
    },
    stateSubText: {
        fontSize: 12,
        color: '#94A3B8',
    },
    candidateRow: {
        borderRadius: 12,
        borderWidth: 1,
        borderColor: '#E2E8F0',
        backgroundColor: '#FFFFFF',
        padding: 12,
        gap: 6,
    },
    candidateRowCurrent: {
        backgroundColor: '#F5F9FF',
        borderColor: '#2563EB',
    },
    candidateTop: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 6,
    },
    candidateName: {
        flexShrink: 1,
        fontSize: 15,
        fontWeight: '800',
        color: '#0F172A',
    },
    currentBadge: {
        backgroundColor: '#2563EB',
        paddingHorizontal: 6,
        paddingVertical: 2,
        borderRadius: 4,
    },
    currentBadgeText: {
        fontSize: 10,
        fontWeight: '800',
        color: '#FFFFFF',
    },
    badgeRow: {
        flexDirection: 'row',
        flexWrap: 'wrap',
        gap: 4,
    },
    reasonBadge: {
        backgroundColor: '#ECFDF5',
        paddingHorizontal: 6,
        paddingVertical: 2,
        borderRadius: 4,
    },
    reasonText: {
        fontSize: 11,
        fontWeight: '700',
        color: '#047857',
    },
    categoryBadge: {
        alignSelf: 'flex-start',
        backgroundColor: '#EFF6FF',
        paddingHorizontal: 6,
        paddingVertical: 2,
        borderRadius: 4,
    },
    categoryText: {
        fontSize: 11,
        fontWeight: '700',
        color: '#1D4ED8',
    },
    candidateAddress: {
        fontSize: 12,
        color: '#64748B',
    },
});
