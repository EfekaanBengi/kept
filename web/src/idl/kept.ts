/**
 * Program IDL in camelCase format in order to be used in JS/TS.
 *
 * Note that this is only a type helper and is not the actual IDL. The original
 * IDL can be found at `target/idl/kept.json`.
 */
export type Kept = {
  "address": "7VuSMEPNctqjXAtm9DsFoeJyGHXrs45BkvrxP9jvdtJK",
  "metadata": {
    "name": "kept",
    "version": "0.1.0",
    "spec": "0.1.0",
    "description": "Kept: group commitment pools on Solana"
  },
  "instructions": [
    {
      "name": "claim",
      "discriminator": [
        62,
        198,
        214,
        193,
        213,
        159,
        108,
        210
      ],
      "accounts": [
        {
          "name": "user",
          "writable": true,
          "signer": true,
          "relations": [
            "member"
          ]
        },
        {
          "name": "group",
          "relations": [
            "member"
          ]
        },
        {
          "name": "member",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  109,
                  101,
                  109,
                  98,
                  101,
                  114
                ]
              },
              {
                "kind": "account",
                "path": "group"
              },
              {
                "kind": "account",
                "path": "user"
              }
            ]
          }
        },
        {
          "name": "userToken",
          "writable": true
        },
        {
          "name": "vault",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  118,
                  97,
                  117,
                  108,
                  116
                ]
              },
              {
                "kind": "account",
                "path": "group"
              }
            ]
          }
        },
        {
          "name": "tokenProgram",
          "address": "TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA"
        }
      ],
      "args": []
    },
    {
      "name": "createGroup",
      "discriminator": [
        79,
        60,
        158,
        134,
        61,
        199,
        56,
        248
      ],
      "accounts": [
        {
          "name": "creator",
          "writable": true,
          "signer": true
        },
        {
          "name": "group",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  103,
                  114,
                  111,
                  117,
                  112
                ]
              },
              {
                "kind": "account",
                "path": "creator"
              },
              {
                "kind": "arg",
                "path": "groupId"
              }
            ]
          }
        },
        {
          "name": "mint"
        },
        {
          "name": "vault",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  118,
                  97,
                  117,
                  108,
                  116
                ]
              },
              {
                "kind": "account",
                "path": "group"
              }
            ]
          }
        },
        {
          "name": "tokenProgram",
          "address": "TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA"
        },
        {
          "name": "systemProgram",
          "address": "11111111111111111111111111111111"
        }
      ],
      "args": [
        {
          "name": "groupId",
          "type": "u64"
        },
        {
          "name": "entryAmount",
          "type": "u64"
        },
        {
          "name": "startTs",
          "type": "i64"
        },
        {
          "name": "dayLength",
          "type": "i64"
        },
        {
          "name": "totalDays",
          "type": "u16"
        },
        {
          "name": "requiredCheckins",
          "type": "u16"
        },
        {
          "name": "maxMembers",
          "type": "u16"
        },
        {
          "name": "isPublic",
          "type": "bool"
        },
        {
          "name": "inviteHash",
          "type": {
            "array": [
              "u8",
              32
            ]
          }
        },
        {
          "name": "attestor",
          "type": "pubkey"
        },
        {
          "name": "moderator",
          "type": "pubkey"
        },
        {
          "name": "metadataHash",
          "type": {
            "array": [
              "u8",
              32
            ]
          }
        }
      ]
    },
    {
      "name": "flagCheckin",
      "discriminator": [
        35,
        135,
        89,
        241,
        205,
        193,
        167,
        177
      ],
      "accounts": [
        {
          "name": "flagger",
          "writable": true,
          "signer": true
        },
        {
          "name": "group",
          "writable": true,
          "relations": [
            "flaggerMember",
            "ownerMember"
          ]
        },
        {
          "name": "flaggerMember",
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  109,
                  101,
                  109,
                  98,
                  101,
                  114
                ]
              },
              {
                "kind": "account",
                "path": "group"
              },
              {
                "kind": "account",
                "path": "flagger"
              }
            ]
          }
        },
        {
          "name": "ownerMember",
          "writable": true
        },
        {
          "name": "checkin",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  99,
                  104,
                  101,
                  99,
                  107,
                  105,
                  110
                ]
              },
              {
                "kind": "account",
                "path": "ownerMember"
              },
              {
                "kind": "account",
                "path": "checkin.day",
                "account": "checkin"
              }
            ]
          }
        },
        {
          "name": "flag",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  102,
                  108,
                  97,
                  103
                ]
              },
              {
                "kind": "account",
                "path": "checkin"
              },
              {
                "kind": "account",
                "path": "flagger"
              }
            ]
          }
        },
        {
          "name": "systemProgram",
          "address": "11111111111111111111111111111111"
        }
      ],
      "args": []
    },
    {
      "name": "joinGroup",
      "discriminator": [
        121,
        56,
        199,
        19,
        250,
        70,
        44,
        184
      ],
      "accounts": [
        {
          "name": "user",
          "writable": true,
          "signer": true
        },
        {
          "name": "group",
          "writable": true
        },
        {
          "name": "member",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  109,
                  101,
                  109,
                  98,
                  101,
                  114
                ]
              },
              {
                "kind": "account",
                "path": "group"
              },
              {
                "kind": "account",
                "path": "user"
              }
            ]
          }
        },
        {
          "name": "userToken",
          "writable": true
        },
        {
          "name": "vault",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  118,
                  97,
                  117,
                  108,
                  116
                ]
              },
              {
                "kind": "account",
                "path": "group"
              }
            ]
          }
        },
        {
          "name": "tokenProgram",
          "address": "TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA"
        },
        {
          "name": "systemProgram",
          "address": "11111111111111111111111111111111"
        }
      ],
      "args": [
        {
          "name": "inviteCode",
          "type": {
            "option": "string"
          }
        }
      ]
    },
    {
      "name": "resolveDispute",
      "docs": [
        "The moderator rules on a disputed check-in. With no ruling in time it stays valid."
      ],
      "discriminator": [
        231,
        6,
        202,
        6,
        96,
        103,
        12,
        230
      ],
      "accounts": [
        {
          "name": "moderator",
          "signer": true
        },
        {
          "name": "group",
          "writable": true,
          "relations": [
            "ownerMember"
          ]
        },
        {
          "name": "ownerMember",
          "writable": true
        },
        {
          "name": "checkin",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  99,
                  104,
                  101,
                  99,
                  107,
                  105,
                  110
                ]
              },
              {
                "kind": "account",
                "path": "ownerMember"
              },
              {
                "kind": "account",
                "path": "checkin.day",
                "account": "checkin"
              }
            ]
          }
        }
      ],
      "args": [
        {
          "name": "reject",
          "type": "bool"
        }
      ]
    },
    {
      "name": "submitCheckin",
      "discriminator": [
        63,
        239,
        24,
        57,
        109,
        65,
        248,
        175
      ],
      "accounts": [
        {
          "name": "user",
          "writable": true,
          "signer": true,
          "relations": [
            "member"
          ]
        },
        {
          "name": "attestor",
          "signer": true
        },
        {
          "name": "group",
          "writable": true,
          "relations": [
            "member"
          ]
        },
        {
          "name": "member",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  109,
                  101,
                  109,
                  98,
                  101,
                  114
                ]
              },
              {
                "kind": "account",
                "path": "group"
              },
              {
                "kind": "account",
                "path": "user"
              }
            ]
          }
        },
        {
          "name": "checkin",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  99,
                  104,
                  101,
                  99,
                  107,
                  105,
                  110
                ]
              },
              {
                "kind": "account",
                "path": "member"
              },
              {
                "kind": "arg",
                "path": "day"
              }
            ]
          }
        },
        {
          "name": "systemProgram",
          "address": "11111111111111111111111111111111"
        }
      ],
      "args": [
        {
          "name": "day",
          "type": "u32"
        },
        {
          "name": "photoHash",
          "type": {
            "array": [
              "u8",
              32
            ]
          }
        }
      ]
    }
  ],
  "accounts": [
    {
      "name": "checkin",
      "discriminator": [
        223,
        250,
        229,
        118,
        66,
        26,
        229,
        161
      ]
    },
    {
      "name": "flag",
      "discriminator": [
        156,
        221,
        153,
        134,
        84,
        147,
        165,
        54
      ]
    },
    {
      "name": "group",
      "discriminator": [
        209,
        249,
        208,
        63,
        182,
        89,
        186,
        254
      ]
    },
    {
      "name": "member",
      "discriminator": [
        54,
        19,
        162,
        21,
        29,
        166,
        17,
        198
      ]
    }
  ],
  "errors": [
    {
      "code": 6000,
      "name": "invalidParams",
      "msg": "Invalid parameters"
    },
    {
      "code": 6001,
      "name": "groupAlreadyStarted",
      "msg": "Group has already started"
    },
    {
      "code": 6002,
      "name": "groupNotStarted",
      "msg": "Group has not started yet"
    },
    {
      "code": 6003,
      "name": "groupFull",
      "msg": "Group is full"
    },
    {
      "code": 6004,
      "name": "invalidInviteCode",
      "msg": "Invalid invite code"
    },
    {
      "code": 6005,
      "name": "wrongDay",
      "msg": "Check-in day does not match the current day"
    },
    {
      "code": 6006,
      "name": "challengeEnded",
      "msg": "Challenge has ended"
    },
    {
      "code": 6007,
      "name": "invalidAttestor",
      "msg": "Invalid attestor"
    },
    {
      "code": 6008,
      "name": "notAMember",
      "msg": "Not a member of this group"
    },
    {
      "code": 6009,
      "name": "cannotFlagOwnCheckin",
      "msg": "Cannot flag your own check-in"
    },
    {
      "code": 6010,
      "name": "flagWindowClosed",
      "msg": "Flag window is closed"
    },
    {
      "code": 6011,
      "name": "alreadyDisputed",
      "msg": "Check-in is already disputed"
    },
    {
      "code": 6012,
      "name": "claimNotOpen",
      "msg": "Claim is not open yet"
    },
    {
      "code": 6013,
      "name": "notEligible",
      "msg": "Not eligible to claim"
    },
    {
      "code": 6014,
      "name": "alreadyClaimed",
      "msg": "Already claimed"
    },
    {
      "code": 6015,
      "name": "mathOverflow",
      "msg": "Math overflow"
    },
    {
      "code": 6016,
      "name": "invalidModerator",
      "msg": "Invalid moderator"
    },
    {
      "code": 6017,
      "name": "moderatorCannotJoin",
      "msg": "The moderator cannot join a group"
    },
    {
      "code": 6018,
      "name": "notDisputed",
      "msg": "Check-in is not disputed"
    },
    {
      "code": 6019,
      "name": "alreadyResolved",
      "msg": "Dispute is already resolved"
    },
    {
      "code": 6020,
      "name": "decisionWindowClosed",
      "msg": "Decision window is closed"
    }
  ],
  "types": [
    {
      "name": "checkin",
      "type": {
        "kind": "struct",
        "fields": [
          {
            "name": "member",
            "type": "pubkey"
          },
          {
            "name": "day",
            "type": "u32"
          },
          {
            "name": "photoHash",
            "type": {
              "array": [
                "u8",
                32
              ]
            }
          },
          {
            "name": "submittedTs",
            "type": "i64"
          },
          {
            "name": "flagCount",
            "type": "u16"
          },
          {
            "name": "disputed",
            "type": "bool"
          },
          {
            "name": "resolved",
            "type": "bool"
          },
          {
            "name": "rejected",
            "type": "bool"
          },
          {
            "name": "bump",
            "type": "u8"
          }
        ]
      }
    },
    {
      "name": "flag",
      "type": {
        "kind": "struct",
        "fields": [
          {
            "name": "checkin",
            "type": "pubkey"
          },
          {
            "name": "flagger",
            "type": "pubkey"
          },
          {
            "name": "bump",
            "type": "u8"
          }
        ]
      }
    },
    {
      "name": "group",
      "type": {
        "kind": "struct",
        "fields": [
          {
            "name": "creator",
            "type": "pubkey"
          },
          {
            "name": "mint",
            "type": "pubkey"
          },
          {
            "name": "attestor",
            "type": "pubkey"
          },
          {
            "name": "moderator",
            "type": "pubkey"
          },
          {
            "name": "groupId",
            "type": "u64"
          },
          {
            "name": "entryAmount",
            "type": "u64"
          },
          {
            "name": "startTs",
            "type": "i64"
          },
          {
            "name": "dayLength",
            "type": "i64"
          },
          {
            "name": "totalDays",
            "type": "u16"
          },
          {
            "name": "requiredCheckins",
            "type": "u16"
          },
          {
            "name": "maxMembers",
            "type": "u16"
          },
          {
            "name": "memberCount",
            "type": "u16"
          },
          {
            "name": "completedCount",
            "type": "u16"
          },
          {
            "name": "totalDeposited",
            "type": "u64"
          },
          {
            "name": "isPublic",
            "type": "bool"
          },
          {
            "name": "inviteHash",
            "type": {
              "array": [
                "u8",
                32
              ]
            }
          },
          {
            "name": "metadataHash",
            "type": {
              "array": [
                "u8",
                32
              ]
            }
          },
          {
            "name": "bump",
            "type": "u8"
          }
        ]
      }
    },
    {
      "name": "member",
      "type": {
        "kind": "struct",
        "fields": [
          {
            "name": "group",
            "type": "pubkey"
          },
          {
            "name": "user",
            "type": "pubkey"
          },
          {
            "name": "checkinCount",
            "type": "u16"
          },
          {
            "name": "lastDay",
            "type": "u32"
          },
          {
            "name": "completed",
            "type": "bool"
          },
          {
            "name": "claimed",
            "type": "bool"
          },
          {
            "name": "bump",
            "type": "u8"
          }
        ]
      }
    }
  ]
};
