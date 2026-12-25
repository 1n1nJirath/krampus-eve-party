import React, { useEffect, useRef, useState } from 'react';
import { connectBigScreens, openBigScreen, type BigScreenAnswer } from '../../utils/bigScreen';
import { Btn } from './kit';

/** Opens the big screen and puts it on full screen from here. */
export const BigScreenButtons: React.FC<{ report: (lines: string[]) => void }> = ({ report }) => {
  const [shown, setShown] = useState<BigScreenAnswer>('WINDOW');
  const screens = useRef<ReturnType<typeof connectBigScreens> | null>(null);
  useEffect(() => {
    const connection = connectBigScreens((answer) => {
      setShown(answer);
      if (answer === 'WAITS_FOR_CLICK') report(['คลิกที่จอใหญ่หนึ่งที แล้วจะเต็มจอเอง']);
    });
    screens.current = connection;
    return connection.close;
  }, [report]);

  const isFull = shown === 'FULL';
  const toggle = async () => {
    if (isFull) {
      screens.current?.exit();
      return;
    }
    const isOpen = await screens.current?.goFull();
    if (!isOpen) {
      report([
        'ไม่เจอจอใหญ่ในเบราว์เซอร์นี้ กด "เปิดจอใหญ่" ก่อน ลากไปที่โปรเจกเตอร์ แล้วกดเต็มจออีกครั้ง',
        'ถ้าจอใหญ่อยู่คนละเครื่อง ให้กดเต็มจอที่เครื่องนั้น (F11 หรือ Ctrl+Cmd+F บน Mac)',
      ]);
    }
  };
  return (
    <>
      <Btn kind="plain" onClick={openBigScreen}>
        เปิดจอใหญ่
      </Btn>
      <Btn on={isFull} onClick={toggle}>
        {isFull ? 'ออกจากเต็มจอ' : 'จอใหญ่เต็มจอ'}
      </Btn>
    </>
  );
};
