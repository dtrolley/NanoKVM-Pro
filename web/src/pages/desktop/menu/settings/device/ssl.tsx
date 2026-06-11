import { useEffect, useState } from 'react';
import { Modal, Switch, Tooltip } from 'antd';
import { CircleAlertIcon } from 'lucide-react';
import { useTranslation } from 'react-i18next';

import * as api from '@/api/vm.ts';

export const Ssl = () => {
  const { t } = useTranslation();

  const [isEnabled, setIsEnabled] = useState(true);
  const [isLoading, setIsLoading] = useState(false);

  useEffect(() => {
    setIsLoading(true);

    api
      .getSSLState()
      .then((rsp) => {
        if (rsp.code === 0 && rsp.data) {
          setIsEnabled(!!rsp.data.enabled);
        }
      })
      .finally(() => {
        setIsLoading(false);
      });
  }, []);

  function onChange(checked: boolean) {
    if (isLoading) return;

    Modal.confirm({
      title: checked
        ? t('settings.device.ssl.enableTitle')
        : t('settings.device.ssl.disableTitle'),
      content: checked
        ? t('settings.device.ssl.enableConfirm')
        : t('settings.device.ssl.disableConfirm'),
      okText: t('settings.device.ssl.okBtn'),
      cancelText: t('settings.device.ssl.cancelBtn'),
      centered: true,
      onOk: () => apply(checked)
    });
  }

  async function apply(checked: boolean) {
    setIsLoading(true);

    const rsp = await api.setSSL(checked);
    if (rsp.code !== 0) {
      console.log(rsp.msg);
      setIsLoading(false);
      return;
    }

    setIsEnabled(checked);

    // The web service restarts on the device with the new protocol; reconnect
    // over it once it is back up (default ports 80/443).
    const target = `${checked ? 'https:' : 'http:'}//${window.location.hostname}`;
    setTimeout(() => {
      window.location.href = target;
    }, 4000);
  }

  return (
    <div className="flex items-center justify-between">
      <div className="flex flex-col space-y-1">
        <div className="flex items-center space-x-2">
          <span>{t('settings.device.ssl.title')}</span>

          <Tooltip
            title={t('settings.device.ssl.tip')}
            className="cursor-pointer text-neutral-500"
            placement="top"
            styles={{ root: { maxWidth: '400px' } }}
          >
            <CircleAlertIcon size={15} />
          </Tooltip>
        </div>
        <span className="text-xs text-neutral-500">{t('settings.device.ssl.description')}</span>
      </div>

      <Switch checked={isEnabled} loading={isLoading} onChange={onChange} />
    </div>
  );
};
