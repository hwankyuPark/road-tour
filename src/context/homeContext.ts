import { useState, useRef, useEffect } from 'react';
import { Animated } from 'react-native';
//import AsyncStorage from '@react-native-async-storage/async-storage';

import { addressFilter } from '../module/address/openapi';
import { KakaoPlaceDocument, searchKakaoCandidates } from '../module/address/kakaoapi';
import { RankedCandidate, rankCandidates, extractRegionHints, toGeoPoint, GeoPoint } from '../module/address/rankCandidates';
import { fetchNearbyRecommendations } from '../module/address/recommend';
import { AddressItem, NearbyFacility } from '../components/card/searchCard';

import {routeApi} from "../module/api/routeApi";
import {toAddressItem, toKakaoDocument} from "../module/api/placeMapper";
import {ApiError} from "../module/api/client";

export function useHomeContext() {
    const [text, setText] = useState('');
    const [isFocused, setIsFocused] = useState(false);
    const [selectedIndex, setSelectedIndex] = useState<number | null>(null);
    const [savedIds, setSavedIds] = useState<string[]>([]);
    const [activeTab, setActiveTab] = useState<'all' | 'saved'>('all');
    const [isAutoSort, setIsAutoSort] = useState(true);
    // 수동 정렬 모드에서 드래그로 순서를 바꾸는 편집 모드
    const [isReorderMode, setIsReorderMode] = useState(false);

    // 1단계(동선 세팅) <-> 2단계(주행 모드) 전환 상태
    const [isDrivingMode, setIsDrivingMode] = useState(false);

    // 목적지 목록 상태 (빈 배열로 시작)
    const [destinationList, setDestinationList] = useState<AddressItem[]>([]);
    const [routeId, setRouteId] = useState<string | null>(null);
    const [isLoading, setIsLoading] = useState(false);

    // 장소 수정 시트 후보 (시트는 한 번에 하나만 열리므로 공용 상태)
    const [placeCandidates, setPlaceCandidates] = useState<RankedCandidate[]>([]);
    const [isCandidateLoading, setIsCandidateLoading] = useState(false);
    const candidateRequestRef = useRef(0); // 늦게 도착한 이전 검색 응답 무시용

    // 로그인 상태 관리
    const [isLoggedIn, setIsLoggedIn] = useState(true);
    const userName = '홍길동';

    const [toastMsg, setToastMsg] = useState<string | null>(null);
    const fadeAnim = useRef(new Animated.Value(0)).current;

    const triggerToast = (msg: string) => {
        setToastMsg(msg);
        Animated.sequence([
            Animated.timing(fadeAnim, { toValue: 1, duration: 150, useNativeDriver: true }),
            Animated.delay(1400),
            Animated.timing(fadeAnim, { toValue: 0, duration: 150, useNativeDriver: true }),
        ]).start(() => setToastMsg(null));
    };
/*
    // 로컬 저장소(AsyncStorage) 동기화
    const syncStorage = async (nextList: AddressItem[], nextSavedIds: string[]) => {
        try {
            await AsyncStorage.setItem(STORAGE_KEY_DESTINATIONS, JSON.stringify(nextList));
            await AsyncStorage.setItem(STORAGE_KEY_SAVED, JSON.stringify(nextSavedIds));
        } catch (error) {
            console.log('저장소 동기화 오류:', error);
        }
    };
*/
    // 앱 시작 시 저장된 목록 불러오기 (깨진 데이터 필터링 포함)

    useEffect(() => {
        const loadToday = async ()=>{
            setIsLoading(true);

            try {
                const {route, places} = await routeApi.getToday();

                if(!route)
                    return;

                setRouteId(route.route_id);
                setIsDrivingMode(route.route_status === 'driving');

                const items = places.map(toAddressItem);
                setDestinationList(items);

                items
                    .filter((item) => !item.isWayPoint)
                    .forEach((item) => {
                        fetchNearbyRecommendations(toKakaoDocument(item))
                            .then((nearbyList) =>
                                setDestinationList((prev) =>
                                    prev.map((p) => (p.id === item.id ? { ...p, nearbyList } : p))
                                )
                            )
                            .catch((error) => console.log('주변 추천 불러오기 오류:', error));
                    });

            }catch (error) {
                triggerToast(error instanceof ApiError ? error.message : '동선을 불러오지 못했어요');
            } finally {
                setIsLoading(false);
            }
        };

        loadToday();
    }, []);

    // 즐겨찾기 토글 + 영구 저장
    const handleToggleSave = (item: AddressItem) => {
        if (!isLoggedIn) {
            triggerToast('로그인이 필요한 기능입니다.');
            return;
        }
        const isAlreadySaved = savedIds.includes(item.id);
        const nextSaved = isAlreadySaved
            ? savedIds.filter((id) => id !== item.id)
            : [...savedIds, item.id];

        setSavedIds(nextSaved);
        //syncStorage(destinationList, nextSaved);
        triggerToast(isAlreadySaved ? '보관함에서 삭제되었습니다.' : '보관함에 저장되었습니다.');
    };

    // 목적지/경유지 개별 삭제
    const handleDeleteDestination = (id: string) => {
        const target = destinationList.find((item) => item.id === id);
        const nextList = destinationList.filter((item) => item.id !== id);
        const nextSaved = savedIds.filter((savedId) => savedId !== id);

        setDestinationList(nextList);
        setSavedIds(nextSaved);
        setSelectedIndex(nextList.length > 0 ? 0 : null);
        //syncStorage(nextList, nextSaved);
        triggerToast(`'${target?.title || '목적지'}' 삭제 완료`);
    };

    // 전체 비우기 (퇴근/새 동선 초기화)
    const handleClearAllDestinations = () => {
        if (destinationList.length === 0) return;
        setDestinationList([]);
        setSelectedIndex(null);
        //syncStorage([], savedIds);
        triggerToast('목적지 리스트를 모두 비웠습니다.');
    };

    // 화면에 보이는 순서와 같은 기준으로 정렬 (완료된 항목은 맨 아래)
    const sortForDisplay = (list: AddressItem[], autoSort: boolean) =>
        [...list].sort((a, b) => {
            if (a.isCompleted !== b.isCompleted) return a.isCompleted ? 1 : -1;
            return autoSort ? (a.distanceKm || 0) - (b.distanceKm || 0) : 0;
        });

    // 자동/수동 정렬 전환
    // 수동으로 바꿀 때 지금 화면에 보이던 거리순 순서를 그대로 저장해서 순서가 갑자기 뒤섞이지 않게 함
    const handleToggleAutoSort = (nextAuto: boolean) => {
        if (!nextAuto && isAutoSort) {
            const selectedId = selectedIndex !== null ? filteredResults[selectedIndex]?.id : undefined;
            const frozen = sortForDisplay(destinationList, true);
            setDestinationList(frozen);
            if (selectedId && activeTab === 'all') {
                const nextIndex = frozen.findIndex((item) => item.id === selectedId);
                setSelectedIndex(nextIndex >= 0 ? nextIndex : null);
            }
        }
        if (nextAuto) setIsReorderMode(false);
        setIsAutoSort(nextAuto);
    };

    // 순서 편집 모드 진입/종료 (진입 시 펼쳐진 카드를 모두 접음)
    const handleToggleReorderMode = () => {
        setSelectedIndex(null);
        setIsReorderMode((prev) => !prev);
    };

    // 드래그 결과 반영: index가 아니라 id 기준으로 재배치
    // orderedIds에 없는 항목(완료된 목적지 등)은 기존 상대 순서대로 뒤에 붙임
    const handleReorder = (orderedIds: string[]) => {
        const byId = new Map(destinationList.map((item) => [item.id, item]));
        const idSet = new Set(orderedIds);
        const reordered = orderedIds
            .map((id) => byId.get(id))
            .filter((item): item is AddressItem => item !== undefined);
        const rest = destinationList.filter((item) => !idSet.has(item.id));
        setDestinationList([...reordered, ...rest]);
        //syncStorage(nextList, savedIds);
    };

    // 장소 수정 후보 검색: 카카오 정확도순 결과를 동선 중심·원문 지역명·카테고리 기준으로 재정렬
    const handleSearchCandidates = async (id: string, keyword: string) => {
        const target = destinationList.find((item) => item.id === id);
        const requestId = ++candidateRequestRef.current;

        setPlaceCandidates([]);
        setIsCandidateLoading(true);

        try {
            const docs = await searchKakaoCandidates(keyword);

            // 동선 중심 계산용: 수정 중인 장소를 뺀 나머지 목적지 좌표
            const routePoints = destinationList
                .filter((item) => item.id !== id)
                .map((item) => toGeoPoint(item.lat, item.lon))
                .filter((point): point is GeoPoint => point !== null);

            const ranked = rankCandidates(docs, {
                routePoints,
                regionHints: target?.regionHints ?? [],
                categoryGroupCode: target?.categoryGroupCode,
            });

            if (requestId === candidateRequestRef.current) setPlaceCandidates(ranked);
        } catch (error) {
            console.log('장소 후보 검색 오류:', error);
            if (requestId === candidateRequestRef.current) setPlaceCandidates([]);
        } finally {
            if (requestId === candidateRequestRef.current) setIsCandidateLoading(false);
        }
    };

    // 장소 수정: 잘못 찾은 장소를 다른 후보로 교체
    // id·메모·경유지 여부·완료 여부·순서는 그대로 두고 장소 정보만 바꾼 뒤, 주변 추천을 새 좌표 기준으로 다시 불러옴
    const handleReplacePlace = async (id: string, candidate: KakaoPlaceDocument) => {
        const applyPatch = (patch: Partial<AddressItem>) =>
            setDestinationList((prev) =>
                prev.map((item) => (item.id === id ? { ...item, ...patch } : item))
            );

        // 원래 검색어가 없던 항목(경유지 등)은 교체 전 장소명을 검색어로 남겨 둠
        const before = destinationList.find((item) => item.id === id);

        applyPatch({
            searchKeyword: before?.searchKeyword || before?.title,
            kakaoId: candidate.id,
            title: candidate.place_name,
            placeName: candidate.place_name,
            roadAddress: candidate.road_address_name || candidate.address_name,
            addressName: candidate.address_name,
            lon: candidate.x,
            lat: candidate.y,
            phone: candidate.phone,
            placeUrl: candidate.place_url,
            categoryGroupCode: candidate.category_group_code,
            categoryGroupName: candidate.category_group_name,
            categoryName: candidate.category_name,
            distance: '계산중...',
            distanceKm: undefined,
            nearbyList: [],
        });
        //syncStorage(nextList, savedIds);
        triggerToast(`'${candidate.place_name}'(으)로 변경됨`);

        try {
            const nearbyList = await fetchNearbyRecommendations(candidate);
            applyPatch({ nearbyList });
        } catch (error) {
            console.log('주변 추천 다시 불러오기 오류:', error);
        }
    };

    // 보관함에서 오늘 동선에 담기
    const handleAddFromSaved = (item: AddressItem) => {
        const cloned: AddressItem = {
            ...item,
            id: `today_${Date.now()}`,
            isCompleted: false,
        };
        const nextList = [cloned, ...destinationList];
        setDestinationList(nextList);
        setActiveTab('all');
        setSelectedIndex(0);
        //syncStorage(nextList, savedIds);
        triggerToast(`'${item.title}' 오늘 동선에 추가됨`);
    };

    // 현장 메모 수정/추가 저장 + 영구 저장
    const handleUpdateMemo = (id: string, newMemo: string) => {
        const nextList = destinationList.map((item) =>
            item.id === id ? { ...item, memo: newMemo || undefined } : item
        );
        setDestinationList(nextList);
        //syncStorage(nextList, savedIds);
        triggerToast(newMemo ? '현장 메모가 저장되었습니다.' : '메모가 삭제되었습니다.');
    };

    const handleQuickPaste = () => {
        setText('오늘 전민동 광세족발(공동현관 #1234) 갔다가 충남대병원 들러서 유성온천역 스벅 가자!');
        triggerToast('클립보드 내용을 붙여넣었습니다.');
    };

    const handleLoginToggle = () => {
        if (isLoggedIn) {
            setIsLoggedIn(false);
            triggerToast('로그아웃 되었습니다.');
        } else {
            setIsLoggedIn(true);
            triggerToast('로그인 되었습니다.');
        }
    };

    // 1단계: 부류별 추천에서 [+ 경유지] 담기 + 영구 저장
    // parentIndex는 화면(filteredResults) 기준 순번이므로 id로 실제 목록 위치를 찾아서 삽입
    const handleAddWaypoint = (fac: NearbyFacility, parentIndex: number) => {
        const newWaypoint: AddressItem = {
            id: `wp_${Date.now()}`,
            title: fac.name,
            roadAddress: fac.roadAddress,
            lat: fac.lat,
            lon: fac.lon,
            distance: fac.distanceText.split(' ')[0],
            distanceKm: 0.1,
            isWayPoint: true,
            isCompleted: false,
        };

        const parentId = filteredResults[parentIndex]?.id;
        const insertAt = parentId ? destinationList.findIndex((item) => item.id === parentId) : -1;
        const nextList = [...destinationList];
        nextList.splice(insertAt >= 0 ? insertAt : parentIndex, 0, newWaypoint);

        setDestinationList(nextList);
        //syncStorage(nextList, savedIds);
        triggerToast(`'${fac.name}' 경유지로 추가됨`);
    };

    // 1단계 -> 2단계 주행 시작
    const handleStartDriving = () => {
        const remaining = destinationList.filter((item) => !item.isCompleted);
        if (remaining.length === 0) {
            triggerToast('안내할 목적지가 없습니다.');
            return;
        }
        setActiveTab('all');
        setIsReorderMode(false);
        setIsDrivingMode(true);
        setSelectedIndex(0);
    };

    // 2단계: 도착 완료 클릭 시 하단 이동 + 모두 완료 시 처음 화면으로 자동 복귀
    const handleCompleteDestination = (id: string) => {
        const updated = destinationList.map((item) =>
            item.id === id ? { ...item, isCompleted: true } : item
        );
        const nextList = [
            ...updated.filter((item) => !item.isCompleted),
            ...updated.filter((item) => item.isCompleted),
        ];

        const remaining = nextList.filter((item) => !item.isCompleted).length;

        setDestinationList(nextList);
        //syncStorage(nextList, savedIds);

        if (remaining === 0) {
            setIsDrivingMode(false);
            setSelectedIndex(null);
            triggerToast('🏁 모든 목적지 방문을 완료했습니다!');
        } else {
            setSelectedIndex(0);
            triggerToast('🎉 도착 완료! 다음 목적지를 안내합니다.');
        }
    };

    // 주소 추출 핸들러 + 영구 저장
    const handleExtractAddress = async () => {
        if (!text.trim()) {
            triggerToast('텍스트를 입력해주세요.');
            return;
        }

        setIsLoading(true);
        try {
            const filterResult = await addressFilter(text);
            if (filterResult && filterResult.length > 0) {
                const regionHints = extractRegionHints(text);
                const newItems: AddressItem[] = filterResult.map((item) => ({
                    ...item,
                    regionHints,
                    isCompleted: false,
                }));
                const nextList = [...newItems, ...destinationList];

                setDestinationList(nextList);
                setSelectedIndex(0);
                setText('');
                //syncStorage(nextList, savedIds);

                const toastMsg = newItems.length === 1
                    ? `[추출 결과] ::: ${newItems[0].title}`
                    : `[추출 결과] ::: ${newItems[0].title} 외 ${newItems.length - 1}곳 추가됨`;
                triggerToast(toastMsg);
            } else {
                triggerToast('목적지를 찾을 수 없습니다.');
            }
        } catch (error) {
            console.log(error);
        } finally {
            setIsLoading(false);
        }
    };

    const filteredResults = sortForDisplay(
        destinationList.filter((item) => {
            if (!isDrivingMode && activeTab === 'saved') return savedIds.includes(item.id);
            return true;
        }),
        isAutoSort
    );

    const completedCount = destinationList.filter((i) => i.isCompleted).length;
    const remainingCount = destinationList.length - completedCount;

    return {
        text,
        setText,
        isFocused,
        setIsFocused,
        selectedIndex,
        setSelectedIndex,
        savedIds,
        activeTab,
        setActiveTab,
        isAutoSort,
        setIsAutoSort,
        handleToggleAutoSort,
        isReorderMode,
        handleToggleReorderMode,
        isDrivingMode,
        setIsDrivingMode,
        destinationList,
        filteredResults,
        completedCount,
        remainingCount,
        isLoading,
        isLoggedIn,
        userName,
        toastMsg,
        fadeAnim,
        triggerToast,
        handleToggleSave,
        handleDeleteDestination,
        handleClearAllDestinations,
        handleReorder,
        handleReplacePlace,
        placeCandidates,
        isCandidateLoading,
        handleSearchCandidates,
        handleAddFromSaved,
        handleUpdateMemo,
        handleQuickPaste,
        handleLoginToggle,
        handleAddWaypoint,
        handleStartDriving,
        handleCompleteDestination,
        handleExtractAddress,
    };
}