import NiceModal from "@ebay/nice-modal-react";
import {
  Box,
  Button,
  Dialog,
  Flex,
  RadioCards,
  Spinner,
  Text,
} from "@radix-ui/themes";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useState } from "react";
import { DebouncedTextField } from "../../../components/inputs/DebouncedTextField";
import type { MediaDTO } from "../../../lib/domain/media/types";
import { fetchWikimediaImportUrl } from "../../../lib/external/wikimedia";
import { externalQueries } from "../../../lib/queries/externalQueries";
import { mediaQueries } from "../../../lib/queries/mediaQueries";
import { uploadMediaFn } from "../../../lib/server-fns/media/uploadMediaFn";

type Props = {
  initialQuery: string;
  onConfirm: (media: MediaDTO[]) => void;
};

export const WikimediaPhotoSelectModal = NiceModal.create<Props>(
  ({ initialQuery, onConfirm }) => {
    const { visible, remove } = NiceModal.useModal();
    const qc = useQueryClient();
    const [uploadError, setUploadError] = useState<string | null>(null);
    const [uploading, setUploading] = useState(false);
    // Keyed by preview url, not index, so a stale pick simply matches nothing new
    const [selectedUrl, setSelectedUrl] = useState<string | null>(null);
    const [query, setQuery] = useState(initialQuery);
    const upload = useServerFn(uploadMediaFn);

    const {
      data: allMedia,
      isPending: loading,
      error: searchError,
    } = useQuery(externalQueries.wikimediaPhotos(query));

    const error = uploadError ?? searchError?.message ?? null;

    const handleExit = () => {
      setSelectedUrl(null);
      remove();
    };

    const handleFinish = async () => {
      const selectedMedia = allMedia?.find((m) => m.previewUrl === selectedUrl);
      if (!selectedMedia) return;

      setUploading(true);
      setUploadError(null);
      try {
        const items = [
          {
            type: "url" as const,
            url: await fetchWikimediaImportUrl(selectedMedia.fileTitle),
            license: selectedMedia.license,
            owner: selectedMedia.owner,
            source: selectedMedia.source,
            title: selectedMedia.title,
          },
        ];

        const uploaded = await upload({ data: { items } });
        onConfirm(uploaded.map((u) => u.media));
        qc.invalidateQueries({ queryKey: mediaQueries.keyAll() });
        handleExit();
      } catch (e) {
        setUploadError(e instanceof Error ? e.message : "Upload failed.");
      } finally {
        setUploading(false);
      }
    };

    return (
      <Dialog.Root
        open={visible}
        onOpenChange={(open) => !open && handleExit()}
      >
        <Dialog.Content maxWidth="400px" aria-describedby={undefined}>
          <Dialog.Title>Import Wikimedia Photos</Dialog.Title>
          <DebouncedTextField
            initialValue={initialQuery}
            onDebouncedChange={setQuery}
            placeholder="Search Wikimedia Commons…"
            mb="3"
          />
          <Flex justify="center">
            {loading ? (
              <Flex align="center" gap="2">
                <Spinner />
                <Text>Searching for photos...</Text>
              </Flex>
            ) : error ? (
              <Text color="red">{error}</Text>
            ) : allMedia?.length === 0 ? (
              <Text color="gray">No photos with usable licenses found.</Text>
            ) : allMedia ? (
              <Box>
                <RadioCards.Root
                  columns="3"
                  gap="1"
                  className="select-image-grid"
                  value={selectedUrl ?? ""}
                  onValueChange={(value) => setSelectedUrl(value || null)}
                >
                  {allMedia.map((m) => (
                    <RadioCards.Item value={m.previewUrl} key={m.previewUrl}>
                      <img src={m.previewUrl} />
                    </RadioCards.Item>
                  ))}
                </RadioCards.Root>
              </Box>
            ) : null}
          </Flex>
          <Flex mt="5" justify="end" gap="2">
            <Button
              variant="soft"
              onClick={() => {
                remove();
              }}
            >
              Cancel
            </Button>
            <Button
              disabled={!allMedia || uploading || selectedUrl === null}
              loading={uploading}
              onClick={handleFinish}
            >
              Confirm
            </Button>
          </Flex>
        </Dialog.Content>
      </Dialog.Root>
    );
  },
);

export async function selectWikimediaPhotos(initialQuery: string) {
  return new Promise<MediaDTO[] | null>((resolve) => {
    NiceModal.show(WikimediaPhotoSelectModal, {
      initialQuery,
      onConfirm: (media) => resolve(media),
    }).then(() => resolve(null));
  });
}
