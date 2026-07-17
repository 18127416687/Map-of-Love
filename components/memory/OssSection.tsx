"use client";

import { useEffect, useState } from "react";
import { Cloud, ServerCog } from "lucide-react";

interface OssSectionProps {
  isAdmin: boolean;
  setStatus: (v: string) => void;
  setIsWorking: (v: boolean) => void;
  isWorking: boolean;
}

interface OssStatus {
  configured: boolean;
  region: string | null;
  bucket: string | null;
  publicBaseUrl: string | null;
}

export function OssSection({ isAdmin, setStatus }: Readonly<OssSectionProps>) {
  const [ossStatus, setOssStatus] = useState<OssStatus | null>(null);
  const [hasLoaded, setHasLoaded] = useState(false);

  useEffect(() => {
    if (!isAdmin) return;

    fetch("/api/settings/oss", { cache: "no-store" })
      .then((res) => {
        if (!res.ok) throw new Error("OSS status API unavailable");
        return res.json();
      })
      .then((data: OssStatus) => setOssStatus(data))
      .catch(() => {
        setOssStatus(null);
        setStatus("对象存储状态读取失败");
      })
      .finally(() => setHasLoaded(true));
  }, [isAdmin, setStatus]);

  const isConfigured = Boolean(ossStatus?.configured);

  return (
    <div className="md:col-span-2 rounded-[8px] border border-[#D8DDD8]/78 bg-[#FAFBF7]/76 p-5 shadow-[0_12px_28px_rgba(90,102,112,0.06)]">
      <p className="flex items-center gap-2 text-sm font-semibold text-[#5A6670]">
        <Cloud className="h-4 w-4" /> 对象存储
      </p>
      <p className="mt-2 text-sm leading-6 text-[#5A6670]/62">
        阿里云 OSS 的访问密钥只从服务器环境变量读取，不会存入页面、浏览器本地存储或接口响应。
      </p>

      {!isAdmin ? (
        <div className="mt-4 rounded-[6px] border border-dashed border-[#E8B8C2] bg-[#F5DCE0]/20 p-4 text-center">
          <p className="text-sm font-semibold text-[#E8B8C2]">请先开启管理员模式</p>
        </div>
      ) : !hasLoaded ? (
        <div className="mt-4 p-4 text-center text-sm text-[#5A6670]/50">加载中...</div>
      ) : (
        <div className="mt-5 grid gap-3 sm:grid-cols-3">
          <StatusField label="状态" value={isConfigured ? "已配置" : "未配置"} active={isConfigured} />
          <StatusField label="地域" value={ossStatus?.region ?? "未设置"} active={isConfigured} />
          <StatusField label="存储桶" value={ossStatus?.bucket ?? "未设置"} active={isConfigured} />
          <StatusField
            label="公开地址"
            value={ossStatus?.publicBaseUrl ?? "使用 OSS 默认地址"}
            active={isConfigured}
            wide
          />
        </div>
      )}

      {isAdmin && hasLoaded && !isConfigured && (
        <p className="mt-4 flex items-start gap-2 rounded-[7px] border border-[#D8DDD8]/70 bg-white/60 p-3 text-xs leading-5 text-[#5A6670]/66">
          <ServerCog className="mt-0.5 h-4 w-4 shrink-0 text-[#A8C8DC]" />
          请在服务器环境变量中配置 ALIYUN_OSS_REGION、ALIYUN_OSS_BUCKET、ALIYUN_OSS_ACCESS_KEY_ID 和
          ALIYUN_OSS_ACCESS_KEY_SECRET。
        </p>
      )}
    </div>
  );
}

function StatusField({
  label,
  value,
  active,
  wide = false,
}: Readonly<{
  label: string;
  value: string;
  active: boolean;
  wide?: boolean;
}>) {
  return (
    <div className={wide ? "sm:col-span-3 rounded-[7px] border border-[#D8DDD8]/70 bg-white/58 p-3" : "rounded-[7px] border border-[#D8DDD8]/70 bg-white/58 p-3"}>
      <p className="text-xs font-semibold text-[#5A6670]/48">{label}</p>
      <p className={`mt-1 break-all text-sm font-semibold ${active ? "text-[#5A6670]" : "text-[#5A6670]/42"}`}>
        {value}
      </p>
    </div>
  );
}
