import { supabase } from './supabase';

export interface RacingOdds {
  bookmaker: string;
  fractional: string;
  decimal: string;
}

export interface RacingRunner {
  horse_id: string;
  horse: string;
  age: string;
  trainer: string;
  jockey: string;
  form: string;
  lbs: string;
  rpr: string;
  odds: RacingOdds[];
}

export interface RaceCard {
  race_id: string;
  course: string;
  course_id: string;
  date: string;
  off_time: string;
  race_name: string;
  distance: string;
  region: string;
  race_class: string;
  type: string;
  prize: string;
  field_size: string;
  going: string;
  surface: string;
  runners: RacingRunner[];
}

export const racingApi = {
  async getRacecardsToday() {
    const today = new Date().toISOString().split('T')[0];

    const { data: races, error } = await supabase
      .from('races')
      .select(`
        id,
        race_number,
        post_time,
        race_name,
        distance,
        status,
        runners_count,
        race_meetings!inner(
          meeting_date,
          ground_condition,
          racing_venues!inner(
            id,
            name,
            country
          )
        )
      `)
      .gte('post_time', new Date().toISOString())
      .eq('race_meetings.meeting_date', today)
      .order('post_time', { ascending: true });

    if (error) {
      console.error('Error fetching races:', error);
      return { racecards: [] };
    }

    const racecards = races?.map(race => {
      const meeting = race.race_meetings as any;
      const venue = meeting.racing_venues as any;
      return {
        race_id: race.id,
        course: venue.name,
        course_id: venue.id,
        date: today,
        off_time: race.post_time,
        race_name: race.race_name || `Race ${race.race_number}`,
        distance: race.distance || 'Unknown',
        region: venue.country,
        race_class: '',
        type: '',
        prize: '',
        field_size: race.runners_count?.toString() || '0',
        going: meeting.ground_condition || 'Good',
        surface: '',
        runners: []
      };
    }) || [];

    const sortedRacecards = racecards.sort((a, b) => {
      const aIsGB = a.region === 'GB' || a.region === 'UK';
      const bIsGB = b.region === 'GB' || b.region === 'UK';

      if (aIsGB && !bIsGB) return -1;
      if (!aIsGB && bIsGB) return 1;

      return a.off_time.localeCompare(b.off_time);
    });

    return { racecards: sortedRacecards };
  },

  async getRacecardsByDay(day: string) {
    const { data: races, error } = await supabase
      .from('races')
      .select(`
        id,
        race_number,
        post_time,
        race_name,
        distance,
        status,
        runners_count,
        race_meetings!inner(
          meeting_date,
          ground_condition,
          racing_venues!inner(
            id,
            name,
            country
          )
        )
      `)
      .eq('race_meetings.meeting_date', day)
      .order('post_time', { ascending: true });

    if (error) {
      console.error('Error fetching races:', error);
      return { racecards: [] };
    }

    const racecards = races?.map(race => {
      const meeting = race.race_meetings as any;
      const venue = meeting.racing_venues as any;
      return {
        race_id: race.id,
        course: venue.name,
        course_id: venue.id,
        date: day,
        off_time: race.post_time,
        race_name: race.race_name || `Race ${race.race_number}`,
        distance: race.distance || 'Unknown',
        region: venue.country,
        race_class: '',
        type: '',
        prize: '',
        field_size: race.runners_count?.toString() || '0',
        going: meeting.ground_condition || 'Good',
        surface: '',
        runners: []
      };
    }) || [];

    const sortedRacecards = racecards.sort((a, b) => {
      const aIsGB = a.region === 'GB' || a.region === 'UK';
      const bIsGB = b.region === 'GB' || b.region === 'UK';

      if (aIsGB && !bIsGB) return -1;
      if (!aIsGB && bIsGB) return 1;

      return a.off_time.localeCompare(b.off_time);
    });

    return { racecards: sortedRacecards };
  },

  async getRacecard(raceId: string) {
    const { data: race, error } = await supabase
      .from('races')
      .select(`
        id,
        race_number,
        post_time,
        race_name,
        distance,
        status,
        runners_count,
        race_meetings!inner(
          meeting_date,
          ground_condition,
          racing_venues!inner(
            id,
            name,
            country
          )
        ),
        race_runners(
          runner_number,
          horse_name,
          jockey_name,
          trainer_name,
          weight,
          age,
          form,
          odds,
          odds_decimal
        )
      `)
      .eq('id', raceId)
      .maybeSingle();

    if (error || !race) {
      console.error('Error fetching race:', error);
      return null;
    }

    const meeting = race.race_meetings as any;
    const venue = meeting.racing_venues as any;

    return {
      race_id: race.id,
      course: venue.name,
      course_id: venue.id,
      date: meeting.meeting_date,
      off_time: race.post_time,
      race_name: race.race_name || `Race ${race.race_number}`,
      distance: race.distance || 'Unknown',
      region: venue.country,
      race_class: '',
      type: '',
      prize: '',
      field_size: race.runners_count?.toString() || '0',
      going: meeting.ground_condition || 'Good',
      surface: '',
      runners: race.race_runners?.map(runner => ({
        horse_id: '',
        horse: runner.horse_name,
        age: runner.age?.toString() || '',
        trainer: runner.trainer_name,
        jockey: runner.jockey_name,
        form: runner.form || '',
        lbs: runner.weight,
        rpr: '',
        odds: [{
          bookmaker: 'General',
          fractional: runner.odds,
          decimal: runner.odds_decimal?.toString() || '1.0'
        }]
      })) || []
    };
  },
};
