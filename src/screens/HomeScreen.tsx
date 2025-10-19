import React, { useEffect, useState } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  ScrollView,
  ActivityIndicator,
  Dimensions,
} from 'react-native';
import { supabase } from '../config/supabase';
import { HomeScreenProps, UserProfile } from '../types';
import {
  fetchUserProfile,
  fetchWorkoutHistory,
  calculateStreak,
  initializeUserProfile,
  getLastDaysWithStatus,
} from '../utils/database';

const { height } = Dimensions.get('window');

const COLORS = {
  background: '#F5F7FA',
  cardBg: '#B8C7E6',
  textDark: '#2C3E50',
  textLight: '#6B7280',
  accent: '#FF6B6B',
  white: '#FFFFFF',
  navActive: '#2C3E50',
  navInactive: '#9CA3AF',
};

export default function HomeScreen({ onJoinCall, onStartSolo, onLogout }: HomeScreenProps) {
  const [loading, setLoading] = useState(true);
  const [streak, setStreak] = useState(0);
  const [historyDays, setHistoryDays] = useState<
    Array<{ date: Date; dateStr: string; completed: boolean }>
  >([]);
  const [userName, setUserName] = useState('');
  const [hasCompletedToday, setHasCompletedToday] = useState(false);

  useEffect(() => {
    loadUserData();
  }, []);

  const loadUserData = async () => {
    try {
      setLoading(true);
      
      // Get current user
      const { data: { user } } = await supabase.auth.getUser();
      
      if (!user) {
        console.error('No user found');
        return;
      }

      // Initialize profile if it doesn't exist
      await initializeUserProfile(user.id);

      // Fetch profile data
      const profile = await fetchUserProfile(user.id);
      
      if (profile) {
        setUserName(profile.first_name || 'User');
        setStreak(profile.current_streak || 0);
      }

      // Fetch workout history
      const completions = await fetchWorkoutHistory(user.id, 7);
      
      // Calculate streak from completions (fallback if profile.current_streak is stale)
      const calculatedStreak = calculateStreak(completions);
      setStreak(calculatedStreak);

      // Get last 7 days with completion status
      const days = getLastDaysWithStatus(completions, 7);
      setHistoryDays(days);

      // Check if user completed workout today
      const today = new Date().toISOString().split('T')[0];
      const todayCompletion = completions.find(c => c.date === today);
      setHasCompletedToday(!!todayCompletion);

    } catch (error) {
      console.error('Error loading user data:', error);
    } finally {
      setLoading(false);
    }
  };

  const formatDate = () => {
    const now = new Date();
    const options: Intl.DateTimeFormatOptions = { 
      weekday: 'long', 
      month: 'long', 
      day: 'numeric' 
    };
    return now.toLocaleDateString('en-US', options).toUpperCase();
  };

  const formatHistoryDate = (date: Date) => {
    const options: Intl.DateTimeFormatOptions = { 
      month: 'long', 
      day: 'numeric' 
    };
    return date.toLocaleDateString('en-US', options).toUpperCase();
  };

  if (loading) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color={COLORS.accent} />
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <ScrollView 
        style={styles.scrollView}
        contentContainerStyle={[
          styles.scrollContent,
          !hasCompletedToday && styles.scrollContentWithCTA
        ]}
        showsVerticalScrollIndicator={false}>
        
        {/* Date Header */}
        <Text style={styles.dateHeader}>{formatDate()}</Text>

        {/* Streak Card */}
        <View style={styles.streakCard}>
          <Text style={styles.streakLabel}>MY STREAK:</Text>
          <View style={styles.streakBadge}>
            <Text style={styles.streakNumber}>{streak}</Text>
          </View>
        </View>

        {/* History Section */}
        <View style={styles.historyHeader}>
          <Text style={styles.historyTitle}>HISTORY</Text>
          <TouchableOpacity>
            <Text style={styles.seeAllLink}>See all</Text>
          </TouchableOpacity>
        </View>

        {/* History List */}
        <View style={styles.historyList}>
          {historyDays.slice(0, 4).map((day, index) => (
            <View key={index} style={styles.historyItem}>
              <Text style={styles.historyDate}>{formatHistoryDate(day.date)}</Text>
              <View style={[styles.checkBox, day.completed && styles.checkBoxCompleted]}>
                {day.completed && <Text style={styles.checkMark}>✓</Text>}
              </View>
            </View>
          ))}
        </View>

        {/* Logout Button (temporary - will be in settings later) */}
        <TouchableOpacity style={styles.logoutButton} onPress={onLogout}>
          <Text style={styles.logoutText}>Logout</Text>
        </TouchableOpacity>
      </ScrollView>

      {/* Fixed CTA Section - Only show if today's workout not completed */}
      {!hasCompletedToday && (
        <View style={styles.fixedCtaContainer}>
          <View style={styles.ctaCard}>
            <Text style={styles.ctaTitle}>DON'T LOSE YOUR STREAK!</Text>
            <View style={styles.ctaButtons}>
              <TouchableOpacity style={styles.ctaButton} onPress={onJoinCall}>
                <Text style={styles.ctaButtonText}>JOIN CALL</Text>
              </TouchableOpacity>
              <TouchableOpacity style={styles.ctaButton} onPress={onStartSolo}>
                <Text style={styles.ctaButtonText}>START</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      )}

      {/* Bottom Navigation */}
      <View style={styles.bottomNav}>
        <TouchableOpacity style={styles.navItem}>
          <Text style={styles.navIconActive}>🏠</Text>
        </TouchableOpacity>
        <TouchableOpacity style={styles.navItem}>
          <Text style={styles.navIconInactive}>📊</Text>
        </TouchableOpacity>
        <TouchableOpacity style={styles.navItem}>
          <Text style={styles.navIconInactive}>⚙️</Text>
        </TouchableOpacity>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: COLORS.background,
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: COLORS.background,
  },
  scrollView: {
    flex: 1,
  },
  scrollContent: {
    padding: 20,
    paddingBottom: 100, // Space for bottom nav
  },
  scrollContentWithCTA: {
    paddingBottom: 240, // Extra space for CTA card + bottom nav
  },
  dateHeader: {
    fontSize: 16,
    fontWeight: '600',
    color: COLORS.textDark,
    marginBottom: 20,
    letterSpacing: 0.5,
  },
  streakCard: {
    backgroundColor: COLORS.cardBg,
    borderRadius: 16,
    padding: 24,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 32,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 8,
    elevation: 3,
  },
  streakLabel: {
    fontSize: 28,
    fontWeight: 'bold',
    color: COLORS.textDark,
    letterSpacing: 0.5,
  },
  streakBadge: {
    backgroundColor: COLORS.white,
    width: 80,
    height: 80,
    borderRadius: 40,
    justifyContent: 'center',
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 2,
  },
  streakNumber: {
    fontSize: 36,
    fontWeight: 'bold',
    color: COLORS.accent,
  },
  historyHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 16,
  },
  historyTitle: {
    fontSize: 20,
    fontWeight: 'bold',
    color: COLORS.textDark,
    letterSpacing: 0.5,
  },
  seeAllLink: {
    fontSize: 14,
    color: COLORS.textLight,
  },
  historyList: {
    marginBottom: 20,
  },
  historyItem: {
    backgroundColor: COLORS.cardBg,
    borderRadius: 12,
    padding: 18,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 4,
    elevation: 1,
  },
  historyDate: {
    fontSize: 16,
    fontWeight: '600',
    color: COLORS.textDark,
    letterSpacing: 0.3,
  },
  checkBox: {
    width: 40,
    height: 40,
    borderRadius: 8,
    backgroundColor: COLORS.white,
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 2,
    borderColor: '#D1D5DB',
  },
  checkBoxCompleted: {
    backgroundColor: COLORS.accent,
    borderColor: COLORS.accent,
  },
  checkMark: {
    color: COLORS.white,
    fontSize: 24,
    fontWeight: 'bold',
  },
  fixedCtaContainer: {
    position: 'absolute',
    bottom: 70, // Just above bottom nav
    left: 0,
    right: 0,
    paddingHorizontal: 20,
    paddingVertical: 10,
    backgroundColor: COLORS.background,
    borderTopWidth: 1,
    borderTopColor: '#E5E7EB',
  },
  ctaCard: {
    backgroundColor: COLORS.cardBg,
    borderRadius: 16,
    padding: 20,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.15,
    shadowRadius: 12,
    elevation: 5,
  },
  ctaTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    color: COLORS.textDark,
    textAlign: 'center',
    marginBottom: 20,
    letterSpacing: 0.5,
  },
  ctaButtons: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: 12,
  },
  ctaButton: {
    flex: 1,
    backgroundColor: '#F5D3C5',
    borderRadius: 20,
    paddingVertical: 16,
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 4,
    elevation: 2,
  },
  ctaButtonText: {
    fontSize: 16,
    fontWeight: 'bold',
    color: COLORS.textDark,
    letterSpacing: 0.5,
  },
  logoutButton: {
    alignSelf: 'center',
    paddingVertical: 12,
    paddingHorizontal: 24,
    marginTop: 10,
    marginBottom: 20,
  },
  logoutText: {
    fontSize: 14,
    color: COLORS.textLight,
    textDecorationLine: 'underline',
  },
  bottomNav: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    height: 70,
    backgroundColor: COLORS.white,
    flexDirection: 'row',
    justifyContent: 'space-around',
    alignItems: 'center',
    borderTopWidth: 1,
    borderTopColor: '#E5E7EB',
    paddingBottom: 10,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: -2 },
    shadowOpacity: 0.05,
    shadowRadius: 8,
    elevation: 5,
  },
  navItem: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 8,
  },
  navIconActive: {
    fontSize: 28,
  },
  navIconInactive: {
    fontSize: 28,
    opacity: 0.4,
  },
});

