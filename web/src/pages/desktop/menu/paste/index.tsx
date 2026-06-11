import { ChangeEvent, useRef, useState } from 'react';
import { Button, Input, Modal, Tooltip, type InputRef } from 'antd';
import { useSetAtom } from 'jotai';
import { ClipboardPasteIcon } from 'lucide-react';
import { useTranslation } from 'react-i18next';

import { paste } from '@/api/hid';
import { isKeyboardEnableAtom } from '@/jotai/keyboard.ts';

const { TextArea } = Input;

// iOS Safari blocks programmatic clipboard reads outside a trusted gesture, so
// this is best-effort only — the manual paste field is always available.
const canReadClipboard =
  typeof navigator !== 'undefined' && !!navigator.clipboard?.readText;

export const Paste = () => {
  const { t } = useTranslation();
  const setIsKeyboardEnable = useSetAtom(isKeyboardEnableAtom);

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [inputValue, setInputValue] = useState('');
  const [status, setStatus] = useState<'' | 'error'>('');
  const [isLoading, setIsLoading] = useState(false);
  const [errMsg, setErrMsg] = useState('');

  const inputRef = useRef<InputRef>(null);

  function onChange(e: ChangeEvent<HTMLTextAreaElement>) {
    const value = e.target.value;
    setStatus(isASCII(value) ? '' : 'error');
    setInputValue(value);
  }

  function readClipboard() {
    if (!canReadClipboard) return;

    navigator.clipboard
      .readText()
      .then((text) => {
        setStatus(isASCII(text) ? '' : 'error');
        setInputValue(text);
        setErrMsg('');
      })
      .catch(() => {
        // Blocked (typical on iOS Safari) — fall back to manual paste.
        setErrMsg(t('keyboard.clipboardDenied'));
        inputRef.current?.focus();
      });
  }

  function submit() {
    if (isLoading) return;
    setIsLoading(true);

    paste(inputValue)
      .then((rsp) => {
        if (rsp.code !== 0) {
          setErrMsg(rsp.msg);
          return;
        }

        setInputValue('');
        setStatus('');
        setErrMsg('');
        setIsModalOpen(false);
      })
      .finally(() => {
        setIsLoading(false);
      });
  }

  function afterOpenChange(open: boolean) {
    if (open) {
      inputRef.current?.focus();
    }

    setIsKeyboardEnable(!open);
  }

  function isASCII(value: string) {
    for (let i = 0; i < value.length; i++) {
      if (value.charCodeAt(i) > 127) {
        return false;
      }
    }
    return true;
  }

  return (
    <>
      <Tooltip title={t('keyboard.paste')} mouseEnterDelay={0.6} placement="bottom">
        <div
          className="flex h-[30px] w-[30px] cursor-pointer items-center justify-center rounded text-neutral-300 hover:bg-neutral-700/80 hover:text-white"
          onClick={() => setIsModalOpen(true)}
        >
          <ClipboardPasteIcon size={18} />
        </div>
      </Tooltip>

      <Modal
        open={isModalOpen}
        centered={false}
        title={t('keyboard.paste')}
        footer={null}
        onCancel={() => setIsModalOpen(false)}
        afterOpenChange={afterOpenChange}
      >
        <div className="pb-3 text-xs text-neutral-500">{t('keyboard.tips')}</div>

        <TextArea
          ref={inputRef}
          value={inputValue}
          status={status}
          showCount
          maxLength={1024}
          autoSize={{ minRows: 5, maxRows: 12 }}
          placeholder={t('keyboard.placeholder')}
          onChange={onChange}
        />

        {errMsg && <div className="pt-1 text-sm text-red-500">{errMsg}</div>}

        <div className="flex justify-center space-x-3 py-3">
          {canReadClipboard && (
            <Button onClick={readClipboard}>{t('keyboard.readClipboard')}</Button>
          )}
          <Button type="primary" loading={isLoading} htmlType="submit" onClick={submit}>
            {t('keyboard.submit')}
          </Button>
        </div>
      </Modal>
    </>
  );
};
