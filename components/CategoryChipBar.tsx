import { View, Text, StyleSheet, ScrollView, TouchableOpacity } from 'react-native';
import { TrendingUp, Users, Newspaper, Circle } from 'lucide-react-native';

interface Category {
  id: string;
  name: string;
  slug: string;
  icon: string;
}

interface CategoryChipBarProps {
  categories: Category[];
  selectedCategory: string;
  onSelectCategory: (categoryId: string) => void;
  isDarkMode?: boolean;
}

export default function CategoryChipBar({
  categories,
  selectedCategory,
  onSelectCategory,
  isDarkMode = false,
}: CategoryChipBarProps) {
  const getIcon = (iconName: string) => {
    const iconMap: Record<string, any> = {
      'football': Circle,
      'box': Circle,
      'car': Circle,
      'trending-up': TrendingUp,
      'users': Users,
      'newspaper': Newspaper,
    };

    return iconMap[iconName] || Circle;
  };

  const styles = getStyles(isDarkMode);

  return (
    <View style={styles.container}>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.scrollContent}
      >
        <TouchableOpacity
          style={[
            styles.chip,
            selectedCategory === 'all' && styles.chipActive,
          ]}
          onPress={() => onSelectCategory('all')}
        >
          <Text
            style={[
              styles.chipText,
              selectedCategory === 'all' && styles.chipTextActive,
            ]}
          >
            All
          </Text>
        </TouchableOpacity>
        {categories.map((category) => {
          const Icon = getIcon(category.icon);
          const isSelected = selectedCategory === category.id;

          return (
            <TouchableOpacity
              key={category.id}
              style={[styles.chip, isSelected && styles.chipActive]}
              onPress={() => onSelectCategory(category.id)}
            >
              <Icon
                size={16}
                color={isSelected ? '#FFFFFF' : (isDarkMode ? '#98989D' : '#8E8E93')}
              />
              <Text
                style={[
                  styles.chipText,
                  isSelected && styles.chipTextActive,
                ]}
              >
                {category.name}
              </Text>
            </TouchableOpacity>
          );
        })}
      </ScrollView>
    </View>
  );
}

const getStyles = (isDarkMode: boolean) => StyleSheet.create({
  container: {
    paddingVertical: 12,
    backgroundColor: isDarkMode ? '#000000' : '#FFFFFF',
    borderBottomWidth: 1,
    borderBottomColor: isDarkMode ? '#1C1C1E' : '#F2F2F7',
  },
  scrollContent: {
    paddingHorizontal: 16,
    gap: 8,
  },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 20,
    backgroundColor: isDarkMode ? '#1C1C1E' : '#F2F2F7',
    borderWidth: 1,
    borderColor: isDarkMode ? '#2C2C2E' : '#E5E5EA',
  },
  chipActive: {
    backgroundColor: '#007AFF',
    borderColor: '#007AFF',
  },
  chipText: {
    fontSize: 14,
    fontWeight: '600',
    color: isDarkMode ? '#98989D' : '#8E8E93',
  },
  chipTextActive: {
    color: '#FFFFFF',
  },
});
