import React, { useMemo, useState } from 'react';
import { Box, Button, Menu, MenuItem } from '@mui/material';
import {
  PlayArrowRounded as PlayIcon,
  Add as AddIcon,
} from '@mui/icons-material';
import { Project, TimeEntry } from '../../types';
import { useLanguage } from '../../contexts/LanguageContext';
import { useSettingsContext } from '../../contexts/SettingsContext';
import { useNow } from '../../hooks/useNow';
import {
  getRecentProjects,
  getTodayTotalMs,
  getTodaySegments,
  getWeekProjectShares,
} from '../../utils/analytics';
import { projectColorManager } from '../../utils/colorUtils';
import { PageHeader } from '../ui/PageHeader';
import { NowCard } from './NowCard';
import { DayTimeline } from './DayTimeline';
import { TodayProjectList } from './TodayProjectList';
import { WeekShareCard } from './WeekShareCard';

const TIMELINE_START = 6;
const TIMELINE_END = 21;

interface TodayViewProps {
  projects: Project[];
  timeEntries: TimeEntry[];
  activeProject: Project | null;
  isRunning: boolean;
  startTime: string | null;
  onToggleProject: (project: Project) => void;
  onStop: () => void;
  onManualEntry: () => void;
  onCreateProject: () => void;
  /** 一覧の下に置く今日の記録など */
  children?: React.ReactNode;
}

export const TodayView: React.FC<TodayViewProps> = ({
  projects,
  timeEntries,
  activeProject,
  isRunning,
  startTime,
  onToggleProject,
  onStop,
  onManualEntry,
  onCreateProject,
  children,
}) => {
  const { t, language } = useLanguage();
  const { settings } = useSettingsContext();
  const baseHours = settings.workHours.baseMonthlyHours;
  const [pickerAnchor, setPickerAnchor] = useState<HTMLElement | null>(null);
  // タイムラインの「現在」線・計測中の帯・日付の切り替わりを1分ごとに反映する
  const nowMs = useNow(60_000);
  const now = useMemo(() => new Date(nowMs), [nowMs]);

  const activeProjects = useMemo(
    () => projects.filter((p) => !p.isArchived),
    [projects]
  );
  const todayTotalMs = useMemo(
    () => getTodayTotalMs(timeEntries, now),
    [timeEntries, now]
  );
  const week = useMemo(
    () => getWeekProjectShares(timeEntries, now),
    [timeEntries, now]
  );
  const segments = useMemo(() => {
    const done = getTodaySegments(
      timeEntries,
      now,
      TIMELINE_START,
      TIMELINE_END
    );
    if (!isRunning || !activeProject || !startTime) return done;
    const running: TimeEntry = {
      id: 'running',
      projectId: activeProject.id,
      startTime,
      endTime: now.toISOString(),
      description: '',
      createdAt: startTime,
      updatedAt: startTime,
    };
    return [
      ...done,
      ...getTodaySegments([running], now, TIMELINE_START, TIMELINE_END).map(
        (s) => ({ ...s, isRunning: true })
      ),
    ];
  }, [timeEntries, isRunning, activeProject, startTime, now]);

  const minutes = now.getHours() * 60 + now.getMinutes();
  const span = (TIMELINE_END - TIMELINE_START) * 60;
  const nowRatio = (minutes - TIMELINE_START * 60) / span;
  const nowPosition = nowRatio >= 0 && nowRatio <= 1 ? nowRatio * 100 : null;

  const dateLabel = new Intl.DateTimeFormat(
    language === 'ja' ? 'ja-JP' : 'en-US',
    {
      dateStyle: 'full',
    }
  ).format(now);

  const pick = (project: Project) => {
    setPickerAnchor(null);
    onToggleProject(project);
  };

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2.75 }}>
      <PageHeader
        title={t('nav.timer')}
        subtitle={dateLabel}
        action={
          <>
            <Button
              variant="outlined"
              startIcon={<PlayIcon />}
              onClick={(e) => setPickerAnchor(e.currentTarget)}
              disabled={activeProjects.length === 0}
              aria-haspopup="menu"
            >
              {t('today.pick.project')}
            </Button>
            <Button
              variant="contained"
              startIcon={<AddIcon />}
              onClick={onManualEntry}
            >
              {t('today.manual')}
            </Button>
            <Menu
              anchorEl={pickerAnchor}
              open={!!pickerAnchor}
              onClose={() => setPickerAnchor(null)}
            >
              {activeProjects.map((project) => (
                <MenuItem
                  key={project.id}
                  onClick={() => pick(project)}
                  sx={{ gap: 1 }}
                >
                  <Box
                    aria-hidden
                    sx={{
                      width: 8,
                      height: 8,
                      borderRadius: '3px',
                      bgcolor: projectColorManager.getColorById(project.id),
                    }}
                  />
                  {project.name}
                </MenuItem>
              ))}
            </Menu>
          </>
        }
      />

      <NowCard
        activeProject={activeProject}
        isRunning={isRunning}
        startTime={startTime}
        recentProjects={getRecentProjects(projects, timeEntries, 3)}
        onStart={onToggleProject}
        onStop={onStop}
      />

      <DayTimeline
        segments={segments}
        projects={projects}
        todayTotalMs={todayTotalMs}
        nowPosition={nowPosition}
        startHour={TIMELINE_START}
        endHour={TIMELINE_END}
      />

      <Box
        sx={{
          display: 'grid',
          gridTemplateColumns: { xs: '1fr', md: '5fr 6fr' },
          gap: 2.75,
          alignItems: 'stretch',
        }}
      >
        <WeekShareCard week={week} projects={projects} />
        <TodayProjectList
          projects={projects}
          timeEntries={timeEntries}
          baseMonthlyHours={baseHours}
          activeProjectId={activeProject?.id ?? null}
          isRunning={isRunning}
          onToggle={onToggleProject}
          onCreateProject={onCreateProject}
        />
      </Box>

      {children}
    </Box>
  );
};
