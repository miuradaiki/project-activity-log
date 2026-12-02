import React from 'react';
import { Box, Tooltip } from '@mui/material';
import { format } from 'date-fns';
import { useLanguage } from '../../contexts/LanguageContext';
import { TimelineSegment } from '../../utils/analytics';
import { Project } from '../../types';
import { projectColorManager } from '../../utils/colorUtils';
import { GraphiteCard } from '../ui/graphite/GraphiteCard';
import { formatClock } from '../../utils/formatters';

interface DayTimelineProps {
  segments: TimelineSegment[];
  /** ツールチップにプロジェクト名を出すために使う */
  projects: Project[];
  /** 見出しの右に出す今日の作業時間 */
  todayTotalMs: number;
  /** 現在時刻の位置（%）。帯の外なら null */
  nowPosition: number | null;
  startHour?: number;
  endHour?: number;
}

const clock = (iso: string) => format(new Date(iso), 'H:mm');

const SegmentTooltip: React.FC<{ segment: TimelineSegment; name: string }> = ({
  segment,
  name,
}) => {
  const { t } = useLanguage();
  const end = segment.isRunning
    ? t('today.timeline.running')
    : clock(segment.endTime);
  return (
    <>
      <Box
        sx={{
          display: 'flex',
          alignItems: 'center',
          gap: 0.75,
          fontWeight: 500,
        }}
      >
        <Box
          aria-hidden
          sx={{
            width: 8,
            height: 8,
            borderRadius: '3px',
            bgcolor: projectColorManager.getColorById(segment.projectId),
          }}
        />
        <span>{name}</span>
      </Box>
      <Box
        sx={{
          mt: 0.25,
          color: 'text.secondary',
          fontVariantNumeric: 'tabular-nums',
        }}
      >
        {`${clock(segment.startTime)} – ${end} · ${segment.minutes} min`}
      </Box>
    </>
  );
};

export const DayTimeline: React.FC<DayTimelineProps> = ({
  segments,
  projects,
  todayTotalMs,
  nowPosition,
  startHour = 6,
  endHour = 21,
}) => {
  const { t } = useLanguage();
  const ticks: number[] = [];
  for (let h = startHour; h <= endHour; h += 3) ticks.push(h);
  // 何時台の作業かを読み取れるよう、帯の中に毎時の区切りを引く（ラベルと同じ3時間ごとは少し濃く）
  const hourLines: number[] = [];
  for (let h = startHour + 1; h < endHour; h++) hourLines.push(h);
  const positionOf = (h: number) =>
    ((h - startHour) / (endHour - startHour)) * 100;

  return (
    <GraphiteCard>
      <Box
        sx={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'baseline',
          gap: 2,
        }}
      >
        <Box sx={{ fontSize: 12, color: 'text.secondary' }}>
          {t('today.timeline')}
        </Box>
        <Box sx={{ display: 'flex', alignItems: 'baseline', gap: 0.75 }}>
          <Box component="span" sx={{ fontSize: 12, color: 'text.secondary' }}>
            {t('today.hours.today')}
          </Box>
          <Box
            component="span"
            sx={(theme) => ({
              fontFamily: theme.custom.tokens.numberFont,
              fontSize: 22,
              fontWeight: 500,
              fontVariantNumeric: 'tabular-nums',
            })}
          >
            {formatClock(todayTotalMs, false)}
          </Box>
          <Box component="span" sx={{ fontSize: 12, color: 'text.secondary' }}>
            h
          </Box>
        </Box>
      </Box>
      <Box
        sx={{
          position: 'relative',
          height: 30,
          borderRadius: 2,
          bgcolor: 'action.hover',
          mt: 1.75,
          mb: 1,
        }}
      >
        {hourLines.map((h) => {
          const major = (h - startHour) % 3 === 0;
          return (
            <Box
              key={h}
              aria-hidden
              data-testid="timeline-hour-line"
              data-hour={h}
              data-major={major}
              sx={(theme) => ({
                position: 'absolute',
                top: 0,
                bottom: 0,
                width: '1px',
                left: `${positionOf(h)}%`,
                bgcolor: major
                  ? theme.custom.tokens.border2
                  : theme.palette.divider,
              })}
            />
          );
        })}
        {segments.map((s) => (
          <Tooltip
            key={s.id}
            placement="top"
            title={
              <SegmentTooltip
                segment={s}
                name={projects.find((p) => p.id === s.projectId)?.name ?? ''}
              />
            }
            slotProps={{
              tooltip: {
                sx: (theme) => ({
                  bgcolor: theme.custom.tokens.surface2,
                  color: 'text.primary',
                  border: `1px solid ${theme.custom.tokens.border2}`,
                  borderRadius: 2,
                  px: 1.25,
                  py: 1,
                  fontSize: 12,
                  fontWeight: 400,
                }),
              },
            }}
          >
            <Box
              data-testid="timeline-segment"
              sx={(theme) => ({
                position: 'absolute',
                top: 4,
                bottom: 4,
                left: `${s.left}%`,
                width: `${s.width}%`,
                minWidth: 3,
                borderRadius: 1.25,
                bgcolor: projectColorManager.getColorById(s.projectId),
                // どの区間を指しているか分かるよう、ホバー中は輪郭を付ける
                '&:hover': {
                  outline: `2px solid ${theme.palette.text.primary}`,
                  outlineOffset: 1,
                },
              })}
            />
          </Tooltip>
        ))}
        {nowPosition !== null && (
          <Box
            data-testid="timeline-now"
            sx={{
              position: 'absolute',
              top: -5,
              bottom: -5,
              width: 2,
              borderRadius: 1,
              left: `${nowPosition}%`,
              bgcolor: 'error.main',
            }}
          />
        )}
      </Box>
      <Box
        sx={{
          display: 'flex',
          justifyContent: 'space-between',
          fontSize: 11,
          color: 'text.disabled',
          fontVariantNumeric: 'tabular-nums',
        }}
      >
        {ticks.map((h) => (
          <span key={h}>{`${h}:00`}</span>
        ))}
      </Box>
    </GraphiteCard>
  );
};
