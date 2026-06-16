"use client";

import { useEffect, useMemo, useState } from "react";
import { Cloud, Save } from "lucide-react";
import { getStoredOssConfig, saveOssConfig, type OssConfig } from "@/lib/client/oss";
import { getStorageMode } from "@/lib/client/storage";
import {
  getObjectStorageProviderLabel,
  type ObjectStorageProvider,
} from "@/lib/objectStorage";
import {
  createObjectStorageFormState,
  getObjectStorageConfigForSave,
  hasObjectStorageFormConfig,
  type ObjectStorageFormValues,
} from "@/lib/objectStorageForm";

interface OssSectionProps {
  isAdmin: boolean;
  setStatus: (v: string) => void;
  setIsWorking: (v: boolean) => void;
  isWorking: boolean;
}

const providers: ObjectStorageProvider[] = ["aliyun", "qiniu"];

export function OssSection({
  isAdmin,
  setStatus,
  setIsWorking,
  isWorking,
}: Readonly<OssSectionProps>) {
  const [provider, setProvider] = useState<ObjectStorageProvider>("qiniu");
  const [region, setRegion] = useState("");
  const [accessKeyId, setAccessKeyId] = useState("");
  const [accessKeySecret, setAccessKeySecret] = useState("");
  const [bucket, setBucket] = useState("");
  const [publicDomain, setPublicDomain] = useState("");
  const [uploadDomain, setUploadDomain] = useState("");
  const [savedConfig, setSavedConfig] = useState<OssConfig | null>(null);
  const [hasStoredCredentials, setHasStoredCredentials] = useState(false);
  const [storedCredentialsProvider, setStoredCredentialsProvider] = useState<ObjectStorageProvider | undefined>();
  const [hasLoaded, setHasLoaded] = useState(false);

  useEffect(() => {
    if (!isAdmin) return;

    const applyConfig = (config?: ObjectStorageFormValues | OssConfig | null, storeCredentials = false) => {
      const state = createObjectStorageFormState(config as OssConfig | null);
      setProvider(state.provider);
      setRegion(state.region);
      setAccessKeyId(state.accessKeyId);
      setAccessKeySecret(state.accessKeySecret);
      setBucket(state.bucket);
      setPublicDomain(state.publicDomain);
      setUploadDomain(state.uploadDomain);
      setHasStoredCredentials(Boolean(state.hasStoredCredentials));
      setStoredCredentialsProvider(state.storedCredentialsProvider);
      setSavedConfig(storeCredentials ? (config as OssConfig | null) ?? null : null);
      setHasLoaded(true);
    };

    if (getStorageMode() === "oss") {
      getStoredOssConfig().then((config) => applyConfig(config, true));
      return;
    }

    fetch("/api/settings/oss")
      .then((res) => {
        if (!res.ok) throw new Error("API not available");
        return res.json();
      })
      .then((data: { config?: ObjectStorageFormValues | null }) => applyConfig(data.config))
      .catch(() => setHasLoaded(true));
  }, [isAdmin]);

  const formValues = useMemo<ObjectStorageFormValues>(
    () => ({
      provider,
      region,
      accessKeyId,
      accessKeySecret,
      bucket,
      publicDomain,
      uploadDomain,
      hasStoredCredentials,
      storedCredentialsProvider,
    }),
    [
      provider,
      region,
      accessKeyId,
      accessKeySecret,
      bucket,
      publicDomain,
      uploadDomain,
      hasStoredCredentials,
      storedCredentialsProvider,
    ],
  );

  const normalizedConfig = useMemo(
    () => getObjectStorageConfigForSave(formValues, savedConfig),
    [formValues, savedConfig],
  );

  const handleSave = async () => {
    setIsWorking(true);
    setStatus("");

    if (!hasObjectStorageFormConfig(formValues, savedConfig)) {
      setIsWorking(false);
      setStatus(provider === "qiniu" ? "请填写七牛云完整配置，包含外链域名" : "请填写阿里云 OSS 完整配置");
      return;
    }

    if (getStorageMode() === "oss") {
      if (!normalizedConfig) {
        setIsWorking(false);
        setStatus(provider === "qiniu" ? "请填写七牛云完整配置，包含外链域名" : "请填写阿里云 OSS 完整配置");
        return;
      }
      await saveOssConfig(normalizedConfig);
      const nextState = createObjectStorageFormState(normalizedConfig);
      setSavedConfig(normalizedConfig);
      setAccessKeyId(nextState.accessKeyId);
      setAccessKeySecret(nextState.accessKeySecret);
      setHasStoredCredentials(Boolean(nextState.hasStoredCredentials));
      setStoredCredentialsProvider(nextState.storedCredentialsProvider);
      setIsWorking(false);
      setStatus(`${getObjectStorageProviderLabel(normalizedConfig.provider)} 配置已保存，之后上传的照片将优先存入云端`);
      return;
    }

    let ok = false;
    try {
      const response = await fetch("/api/settings/oss", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(formValues),
      });
      if (!response.ok) throw new Error("API not available");
      const data = (await response.json().catch(() => null)) as { config?: ObjectStorageFormValues | null } | null;
      const nextState = createObjectStorageFormState(data?.config ?? null);
      setProvider(nextState.provider);
      setRegion(nextState.region);
      setAccessKeyId(nextState.accessKeyId);
      setAccessKeySecret(nextState.accessKeySecret);
      setBucket(nextState.bucket);
      setPublicDomain(nextState.publicDomain);
      setUploadDomain(nextState.uploadDomain);
      setHasStoredCredentials(Boolean(nextState.hasStoredCredentials));
      setStoredCredentialsProvider(nextState.storedCredentialsProvider);
      ok = true;
    } catch {
      ok = false;
    }

    setIsWorking(false);
    setStatus(ok ? `${getObjectStorageProviderLabel(provider)} 配置已保存，之后上传的照片将优先存入云端` : "保存对象存储配置失败");
  };

  const handleClear = async () => {
    setIsWorking(true);
    setStatus("");

    if (getStorageMode() === "oss") {
      await saveOssConfig(null);
      resetFields();
      setStatus("对象存储配置已清除，照片将恢复为本地存储");
      setIsWorking(false);
      return;
    }

    let ok = false;
    try {
      const response = await fetch("/api/settings/oss", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({}),
      });
      if (!response.ok) throw new Error("API not available");
      ok = true;
    } catch {
      ok = false;
    }

    if (ok) {
      resetFields();
      setStatus("对象存储配置已清除，照片将恢复为本地存储");
    } else {
      setStatus("清除对象存储配置失败");
    }
    setIsWorking(false);
  };

  const isConfigured = hasObjectStorageFormConfig(formValues, savedConfig);

  return (
    <div className="md:col-span-2 rounded-[8px] border border-[#D8DDD8]/78 bg-[#FAFBF7]/76 p-5 shadow-[0_12px_28px_rgba(90,102,112,0.06)]">
      <p className="flex items-center gap-2 text-sm font-semibold text-[#5A6670]">
        <Cloud className="h-4 w-4" /> 对象存储配置
      </p>
      <p className="mt-2 text-sm leading-6 text-[#5A6670]/62">
        选择云存储厂商并填写访问参数。配置完成后，新上传的照片和云端数据会优先写入对应对象存储；信息不完整时继续使用本地存储。
      </p>

      {!isAdmin ? (
        <div className="mt-4 rounded-[6px] border border-dashed border-[#E8B8C2] bg-[#F5DCE0]/20 p-4 text-center">
          <p className="text-sm font-semibold text-[#E8B8C2]">请先开启管理员模式</p>
        </div>
      ) : !hasLoaded ? (
        <div className="mt-4 p-4 text-center text-sm text-[#5A6670]/50">加载中...</div>
      ) : (
        <>
          <div className="mt-5 inline-flex rounded-[7px] border border-[#D8DDD8] bg-white/70 p-1">
            {providers.map((item) => (
              <button
                key={item}
                type="button"
                onClick={() => setProvider(item)}
                className={`rounded-[6px] px-4 py-2 text-sm font-semibold transition ${
                  provider === item
                    ? "bg-[#5A6670] text-white shadow-sm"
                    : "text-[#5A6670]/70 hover:bg-[#FAFBF7]"
                }`}
              >
                {getObjectStorageProviderLabel(item)}
              </button>
            ))}
          </div>

          <div className="mt-5 grid gap-4 sm:grid-cols-2">
            <Field
              label={provider === "qiniu" ? "Region（如 z0 / z1 / z2）" : "Region（如 oss-cn-hangzhou）"}
              value={region}
              onChange={setRegion}
              placeholder={provider === "qiniu" ? "z2" : "oss-cn-hangzhou"}
            />
            <Field
              label="Bucket 名称"
              value={bucket}
              onChange={setBucket}
              placeholder="你的 bucket 名称"
            />
            <Field
              label={provider === "qiniu" ? "AccessKey" : "AccessKeyId"}
              value={accessKeyId}
              onChange={setAccessKeyId}
              placeholder={provider === "qiniu" ? "你的 AccessKey" : "你的 AccessKeyId"}
              secret
            />
            <Field
              label={provider === "qiniu" ? "SecretKey" : "AccessKeySecret"}
              value={accessKeySecret}
              onChange={setAccessKeySecret}
              placeholder={provider === "qiniu" ? "你的 SecretKey" : "你的 AccessKeySecret"}
              secret
            />
            {provider === "qiniu" && (
              <>
                <Field
                  label="外链域名"
                  value={publicDomain}
                  onChange={setPublicDomain}
                  placeholder="https://cdn.example.com"
                />
                <Field
                  label="上传域名（可选）"
                  value={uploadDomain}
                  onChange={setUploadDomain}
                  placeholder="默认按 Region 使用 up-<region>.qiniup.com"
                />
              </>
            )}
          </div>
        </>
      )}

      {isAdmin && hasLoaded && (
        <div className="mt-6 flex flex-col gap-4 border-t border-[#D8DDD8]/50 pt-5 sm:flex-row sm:items-center sm:justify-between">
          <span className={`text-xs font-semibold ${isConfigured ? "text-[#7BA8B8]" : "text-[#5A6670]/50"}`}>
            {isConfigured ? `${getObjectStorageProviderLabel(provider)} 参数已填写` : "未开启云端存储，使用本地存储"}
          </span>
          <div className="flex flex-wrap items-center gap-3">
            <button
              className="whitespace-nowrap flex items-center gap-2 rounded-[7px] border border-[#D8DDD8] px-4 py-2 text-sm font-semibold text-[#5A6670]/70 transition hover:bg-[#FAFBF7] disabled:opacity-50"
              type="button"
              onClick={handleClear}
              disabled={isWorking}
            >
              一键清除
            </button>
            <button
              className="whitespace-nowrap flex items-center gap-2 rounded-[7px] bg-[#5A6670] px-4 py-2 text-sm font-semibold text-white transition hover:bg-[#5A6670]/80 disabled:opacity-50"
              type="button"
              onClick={handleSave}
              disabled={isWorking}
            >
              <Save className="h-4 w-4" />
              保存对象存储配置
            </button>
          </div>
        </div>
      )}
    </div>
  );

  function resetFields() {
    setProvider("qiniu");
    setRegion("");
    setAccessKeyId("");
    setAccessKeySecret("");
    setBucket("");
    setPublicDomain("");
    setUploadDomain("");
    setSavedConfig(null);
    setHasStoredCredentials(false);
    setStoredCredentialsProvider(undefined);
  }
}

function Field({
  label,
  value,
  onChange,
  placeholder,
  secret = false,
}: Readonly<{
  label: string;
  value: string;
  onChange: (value: string) => void;
  placeholder: string;
  secret?: boolean;
}>) {
  return (
    <div>
      <label className="mb-1 block text-xs font-semibold text-[#5A6670]/70">{label}</label>
      <input
        type={secret ? "password" : "text"}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="w-full rounded-[6px] border border-[#D8DDD8] px-3 py-2 text-sm outline-none transition focus:border-[#A8C8DC]"
        placeholder={placeholder}
      />
    </div>
  );
}
