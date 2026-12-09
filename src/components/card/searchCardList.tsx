import { StyleSheet, Text, TouchableOpacity, View } from "react-native";
import { styles } from "@/css/home";
import { SearchCard } from "@/components/card/searchCard";
import { useHome } from "@/hooks/useHomeRoute";
import { ReorderList } from "@/components/card/reorderList";

export function CardList()
{
    const {
        filteredResults,
        activeTab,
        selectedIndex,
        setSelectedIndex,
        savedIds,
        isDrivingMode,
        isAutoSort,
        isReorderMode,
        handleToggleReorderMode,
        handleReorder,
        handleReplacePlace,
        placeCandidates,
        isCandidateLoading,
        handleSearchCandidates,
        triggerToast,
        handleToggleSave,
        handleDeleteDestination,
        handleUpdateMemo,
        handleAddFromSaved,
        handleAddWaypoint,
        handleCompleteDestination,
    } = useHome();

    // 순서 편집은 수동 정렬 + 세팅 단계 + 목적지 탭에서만, 완료되지 않은 목적지만 대상
    const reorderTargets = filteredResults.filter((item) => !item.isCompleted);
    const canReorder = !isAutoSort && !isDrivingMode && activeTab === 'all' && reorderTargets.length > 1;
    const showReorder = canReorder && isReorderMode;

    return (
        <View style={styles.resultList}>
            {canReorder && (
                <View style={listStyles.reorderBar}>
                    <Text style={listStyles.reorderHint}>
                        {showReorder ? '≡ 손잡이를 끌어서 순서를 바꾸세요' : '방문 순서를 바꾸려면 순서 편집을 누르세요'}
                    </Text>
                    <TouchableOpacity
                        onPress={handleToggleReorderMode}
                        activeOpacity={0.8}
                        style={[listStyles.reorderBtn, showReorder && listStyles.reorderBtnDone]}
                    >
                        <Text style={[listStyles.reorderBtnText, showReorder && listStyles.reorderBtnTextDone]}>
                            {showReorder ? '완료' : '↕ 순서 편집'}
                        </Text>
                    </TouchableOpacity>
                </View>
            )}

            {showReorder ? (
                <ReorderList items={reorderTargets} onReorder={handleReorder} />
            ) : filteredResults.length === 0 ? (
                <View style={styles.emptyState}>
                    <Text style={styles.emptyText}>
                        {activeTab === 'saved' ? '보관함에 저장된 장소가 없습니다.' : '저장된 목적지가 없습니다.'}
                    </Text>
                </View>
            ) : (
                filteredResults.map((item, index) => {
                    const isSelected = selectedIndex === index;
                    const isSaved = savedIds.includes(item.id);
                    return (
                        <SearchCard
                            key={item.id}
                            item={item}
                            orderNumber={index + 1}
                            totalCount={filteredResults.length}
                            isSelected={isSelected}
                            isSaved={isSaved}
                            isDrivingMode={isDrivingMode}
                            isAutoSort={isAutoSort}
                            isSavedTab={activeTab === 'saved'}
                            onSelect={() => {
                                if (isDrivingMode) {
                                    if (!item.isCompleted && selectedIndex !== index) {
                                        setSelectedIndex(index);
                                        triggerToast(`'${item.title}'(으)로 목적지 변경`);
                                    }
                                } else {
                                    setSelectedIndex(isSelected ? null : index);
                                }
                            }}
                            onToggleSave={handleToggleSave}
                            onDelete={handleDeleteDestination}
                            onUpdateMemo={handleUpdateMemo}
                            onAddFromSaved={handleAddFromSaved}
                            onAddWaypoint={handleAddWaypoint}
                            onComplete={handleCompleteDestination}
                            onReplacePlace={handleReplacePlace}
                            placeCandidates={placeCandidates}
                            isCandidateLoading={isCandidateLoading}
                            onSearchCandidates={handleSearchCandidates}
                        />
                    );
                })
            )}
        </View>
    );
}

const listStyles = StyleSheet.create({
    reorderBar: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        gap: 8,
    },
    reorderHint: {
        flex: 1,
        fontSize: 12,
        fontWeight: '600',
        color: '#64748B',
    },
    reorderBtn: {
        paddingHorizontal: 12,
        paddingVertical: 7,
        borderRadius: 8,
        backgroundColor: '#EFF6FF',
        borderWidth: 1,
        borderColor: '#BFDBFE',
    },
    reorderBtnDone: {
        backgroundColor: '#2563EB',
        borderColor: '#2563EB',
    },
    reorderBtnText: {
        fontSize: 12,
        fontWeight: '800',
        color: '#2563EB',
    },
    reorderBtnTextDone: {
        color: '#FFFFFF',
    },
});
