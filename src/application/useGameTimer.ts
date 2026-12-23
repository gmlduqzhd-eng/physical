import { useState, useEffect } from 'react';
import type { GameRoom } from '../domain/types';
import { roomSecondsLeft } from '../domain/roomTime';
import { timeOffset } from './timeSync';

export const useGameTimer = (gameRoom: GameRoom | null) => {
  const [timeLeft, setTimeLeft] = useState<number>(300);

  useEffect(() => {
    if (!gameRoom) {
      setTimeLeft(300);
      return;
    }

      const activeStatuses = ['playing', 'boss_raid', 'time_attack', 'defense', 'zombie', 'mafia', 'tsunami'];
      
      const updateTimer = () => {
        setTimeLeft(roomSecondsLeft(gameRoom, Date.now() + timeOffset));
      };

      // Initial update when gameRoom changes
      updateTimer();

      const interval = setInterval(() => {
        if (activeStatuses.includes(gameRoom.status)) {
          updateTimer();
        }
      }, 1000);

    return () => clearInterval(interval);
  }, [gameRoom]);

  const mins = Math.floor(timeLeft / 60).toString().padStart(2, '0');
  const secs = (timeLeft % 60).toString().padStart(2, '0');
  const isDanger = timeLeft > 0 && timeLeft <= 60;
  const isTimeUp = timeLeft <= 0;

  return { timeLeft, mins, secs, isDanger, isTimeUp };
};
