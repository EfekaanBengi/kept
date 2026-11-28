# Solana + Anchor toolchain for Kept (no local WSL distro needed).
FROM node:24-bookworm-slim AS node

FROM rust:1.95-bookworm

RUN apt-get update \
 && apt-get install -y --no-install-recommends \
      build-essential pkg-config libssl-dev libudev-dev libclang-dev protobuf-compiler bzip2 \
 && rm -rf /var/lib/apt/lists/*

COPY --from=node /usr/local/bin/node /usr/local/bin/node
COPY --from=node /usr/local/lib/node_modules /usr/local/lib/node_modules
RUN ln -s ../lib/node_modules/npm/bin/npm-cli.js /usr/local/bin/npm \
 && ln -s ../lib/node_modules/npm/bin/npx-cli.js /usr/local/bin/npx

# Agave (Solana CLI) from the official installer.
RUN curl -sSfL https://release.anza.xyz/stable/install -o /tmp/agave.sh \
 && sh /tmp/agave.sh && rm /tmp/agave.sh
ENV PATH="/root/.local/share/solana/install/active_release/bin:${PATH}"

RUN cargo install --git https://github.com/solana-foundation/anchor --tag v1.2.2 anchor-cli --locked

WORKDIR /work
