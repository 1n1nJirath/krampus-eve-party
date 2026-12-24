import React, { useState } from 'react';
import { getConfiguredAdminPin } from '../../logic/emergencyRecovery';

/** Asks for the GM's PIN and calls `onRight` once it matches. */
export const PinForm: React.FC<{ onRight: () => void; button?: string }> = ({
  onRight,
  button = 'เข้า',
}) => {
  const [pin, setPin] = useState('');
  const [isWrong, setIsWrong] = useState(false);
  return (
    <form
      className="gm-stack"
      onSubmit={(e) => {
        e.preventDefault();
        setPin('');
        if (pin.trim() === getConfiguredAdminPin()) onRight();
        else setIsWrong(true);
      }}
    >
      <label className="gm-field">
        <span>PIN ของ GM</span>
        <input
          className="gm-input"
          type="password"
          inputMode="numeric"
          autoFocus
          maxLength={12}
          value={pin}
          onChange={(e) => {
            setPin(e.target.value);
            setIsWrong(false);
          }}
        />
      </label>
      {isWrong && (
        <p role="alert" className="gm-bad">
          PIN ไม่ถูก ลองอีกครั้ง
        </p>
      )}
      <button type="submit" className="gm-btn" data-kind="primary" disabled={!pin.trim()}>
        {button}
      </button>
    </form>
  );
};
