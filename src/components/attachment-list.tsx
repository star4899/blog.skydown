import type { FileAsset } from "@/types/api";

interface AttachmentListProps {
  files: FileAsset[];
}

const formatFileSize = (size: number): string => {
  const kilobytes = size / 1024;
  if (kilobytes < 1024) return `${kilobytes.toFixed(2)} KB`;
  return `${(kilobytes / 1024).toFixed(2)} MB`;
};

export const AttachmentList = ({ files }: AttachmentListProps) => {
  if (files.length === 0) return null;

  return (
    <div className="mt-5 border border-dashed border-border px-5 py-[10px]">
      <table className="w-full">
        <caption className="sr-only">업로드 파일 목록</caption>
        <colgroup>
          <col className="w-[70%]" />
          <col className="w-[30%]" />
        </colgroup>
        <thead>
          <tr>
            <th className="py-[5px]">첨부파일</th>
            <th className="py-[5px]">첨부파일 용량</th>
          </tr>
        </thead>
        <tbody>
          {files.map((file) => (
            <tr key={file.fileName}>
              <td className="border-t border-[#dedede] py-[5px] text-center">
                <a
                  href={`/upload/${file.fileName}`}
                  download={file.fileOriginName}
                  className="text-blue-700 hover:underline"
                >
                  {file.fileOriginName}
                </a>
              </td>
              <td className="border-t border-[#dedede] py-[5px] text-center">
                {formatFileSize(file.size)}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
};
