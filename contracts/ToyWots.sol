// SPDX-License-Identifier: MIT
pragma solidity ^0.8.28;

/// @title Experimental, single-use hash-chain signature verifier (Winternitz-like).
/// @notice A TEACHING PROTOTYPE. Not WOTS+, XMSS, SLH-DSA, audited or production safe.
/// @dev 64 message nibbles + 3 checksum nibbles = 67 chains; each chain has 15 steps.
///      Every authorization MUST use a different committed public key.
library ToyWots {
    uint256 internal constant CHAINS = 67;
    uint256 internal constant SIG_BYTES = 67 * 32;

    function verify(
        bytes32 messageDigest,
        bytes calldata signature,
        bytes32 publicCommitment
    ) internal pure returns (bool) {
        if (publicCommitment == bytes32(0) || signature.length != SIG_BYTES) return false;

        uint256 message = uint256(messageDigest);
        uint256 checksum;
        for (uint256 i = 0; i < 64; ++i) {
            checksum += 15 - ((message >> (252 - i * 4)) & 15);
        }
        bytes32[67] memory endpoints;
        for (uint256 i = 0; i < CHAINS; ++i) {
            uint256 digit;
            if (i < 64) {
                digit = (message >> (252 - i * 4)) & 15;
            } else {
                digit = (checksum >> ((66 - i) * 4)) & 15;
            }
            bytes32 current;
            assembly {
                current := calldataload(add(signature.offset, mul(i, 32)))
            }
            for (uint256 step = digit; step < 15; ++step) {
                current = keccak256(abi.encodePacked(bytes1(0x01), uint16(i), uint8(step), current));
            }
            endpoints[i] = current;
        }
        return keccak256(abi.encodePacked(endpoints)) == publicCommitment;
    }
}
