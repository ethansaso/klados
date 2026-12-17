import NiceModal from "@ebay/nice-modal-react";
import {
  Box,
  Button,
  Checkbox,
  CheckboxCards,
  Dialog,
  Flex,
  Spinner,
  Text,
} from "@radix-ui/themes";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import type { MediaDTO } from "../../../../../../lib/domain/media/types";
import { inatPhotoToUploadItem } from "../../../../../../lib/external/inat";
import { externalQueries } from "../../../../../../lib/queries/externalQueries";
import { mediaQueries } from "../../../../../../lib/queries/mediaQueries";
import { uploadMediaFn } from "../../../../../../lib/server-fns/media/uploadMediaFn";

type Props = {
  inatId: number;
  onConfirm: (media: MediaDTO[]) => void;
};

const SELECT_ALL_ID = "inat-select-all";

const InatPhotoSelectModal = NiceModal.create<Props>(
  ({ inatId, onConfirm }) => {
    const { visible, resolve, remove } = NiceModal.useModal();
    const qc = useQueryClient();
    const [uploadError, setUploadError] = useState<string | null>(null);
    const [uploading, setUploading] = useState(false);
    // Tracks deselections so everything starts selected, even before loading
    const [deselectedIds, setDeselectedIds] = useState<Set<number>>(
      () => new Set(),
    );

    const {
      data,
      isPending: loading,
      error: fetchError,
    } = useQuery(externalQueries.inatTaxonImport(inatId));
    const allMedia = data?.photos ?? null;
    const allIds = allMedia?.map((_, idx) => idx) ?? [];
    const selectedIds = allIds.filter((idx) => !deselectedIds.has(idx));
    const error = uploadError ?? fetchError?.message ?? null;

    const handleExit = () => {
      setDeselectedIds(new Set());
      // `remove()` alone leaves the `show()` promise pending forever
      resolve();
      remove();
    };

    const handleFinish = async () => {
      if (!allMedia) return;
      const selectedMedia = allMedia.filter(
        (_, idx) => !deselectedIds.has(idx),
      );
      if (!selectedMedia.length) {
        onConfirm([]);
        handleExit();
        return;
      }

      setUploading(true);
      setUploadError(null);
      try {
        const uploaded = await uploadMediaFn({
          data: { items: selectedMedia.map(inatPhotoToUploadItem) },
        });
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
          <Dialog.Title>Import iNaturalist Photos</Dialog.Title>
          <Flex justify="center">
            {loading ? (
              <Flex align="center" gap="2">
                <Spinner />
                <Text>Searching for photos...</Text>
              </Flex>
            ) : error ? (
              <Text color="red">{error}</Text>
            ) : allMedia ? (
              <Box width="100%">
                {allMedia.length !== 0 && (
                  <Flex align="center" justify="between" mb="2">
                    <Flex align="center" gap="2">
                      <Checkbox
                        id={SELECT_ALL_ID}
                        checked={
                          selectedIds.length === 0
                            ? false
                            : selectedIds.length === allMedia.length
                              ? true
                              : "indeterminate"
                        }
                        onCheckedChange={(checked) =>
                          setDeselectedIds(
                            checked ? new Set() : new Set(allIds),
                          )
                        }
                      />
                      <Text
                        as="label"
                        htmlFor={SELECT_ALL_ID}
                        size="2"
                        style={{ userSelect: "none" }}
                      >
                        All
                      </Text>
                    </Flex>
                    <Text size="2" color="gray">
                      {selectedIds.length} of {allMedia.length} selected
                    </Text>
                  </Flex>
                )}
                <CheckboxCards.Root
                  columns="3"
                  gap="1"
                  className="select-image-grid"
                  value={selectedIds.map(String)}
                  onValueChange={(values) => {
                    const selected = new Set(values.map(Number));
                    setDeselectedIds(
                      new Set(allIds.filter((idx) => !selected.has(idx))),
                    );
                  }}
                >
                  {allMedia.length !== 0 ? (
                    allMedia.map((m, i) => (
                      <CheckboxCards.Item value={String(i)} key={m.previewUrl}>
                        <img src={m.previewUrl} />
                      </CheckboxCards.Item>
                    ))
                  ) : (
                    <Text>No photos with usable licenses found.</Text>
                  )}
                </CheckboxCards.Root>
              </Box>
            ) : null}
          </Flex>
          <Flex mt="5" justify="end" gap="2">
            <Button variant="soft" onClick={handleExit}>
              Cancel
            </Button>
            <Button
              disabled={!allMedia || uploading}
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

export async function selectInatPhotos(inatId: number) {
  return new Promise<MediaDTO[] | null>((resolve) => {
    NiceModal.show(InatPhotoSelectModal, {
      inatId,
      onConfirm: (media) => resolve(media),
    }).then(() => resolve(null));
  });
}
