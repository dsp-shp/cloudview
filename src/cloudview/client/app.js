// src/cloudview/client/src/app.jsx
import { h as h5, render } from "https://esm.sh/preact@10.26.4";

// src/cloudview/client/src/pages/login.jsx
import { h } from "https://esm.sh/preact@10.26.4";
function LoginPage({ password, setPassword, unlockError, setUnlockError, unlockSuccess, shake, submitPassword }) {
  return /* @__PURE__ */ h("main", { class: "login" }, /* @__PURE__ */ h("form", { onSubmit: submitPassword }, /* @__PURE__ */ h(
    "input",
    {
      id: "password",
      class: shake ? "shake-error" : "",
      type: "password",
      value: password,
      required: true,
      autoFocus: true,
      autoComplete: "current-password",
      onInput: (e) => {
        setPassword(e.currentTarget.value);
        if (unlockError) setUnlockError(false);
      },
      onBlur: (e) => {
        const input = e.currentTarget;
        setTimeout(() => input.focus(), 0);
      },
      placeholder: "PASSWORD",
      style: {
        fontWeight: 1e3,
        color: unlockSuccess ? "#00ff00" : unlockError ? "#ff3b30" : "#ffffff",
        minWidth: "0",
        maxWidth: "100%",
        boxSizing: "border-box",
        textAlign: "center",
        transition: "width 0.1s, color 0.2s",
        display: "block",
        margin: "0 auto",
        background: "transparent",
        caretColor: "transparent"
      }
    }
  )));
}

// src/cloudview/client/src/pages/browser.jsx
import { h as h2 } from "https://esm.sh/preact@10.26.4";

// src/cloudview/client/src/icons/folder.js
var IconFolder = `<svg width="24" height="24" viewBox="0 0 1024 1024" fill="none" xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink">
<mask id="mask0_1_64" style="mask-type:alpha" maskUnits="userSpaceOnUse" x="42" y="124" width="940" height="790">
<use xlink:href="#stroke0_1_64" fill="url(#paint0_linear_1_64)"/>
<mask id="stroke1_1_64" fill="white">
<use xlink:href="#stroke0_1_64"/>
</mask>
<path d="M81.3127 954.152L82.6747 951.479L81.3127 954.152ZM942.687 954.152L941.325 951.479L942.687 954.152ZM974.152 922.687L976.826 924.049L974.152 922.687ZM866.8 962V959H157.2V962V965H866.8V962ZM42 846.8H45V246H42H39V846.8H42ZM157.2 124V127H301V124V121H157.2V124ZM982 313.2H979V846.8H982H985V313.2H982ZM477.5 198V201H866.8V198V195H477.5V198ZM157.2 962V959C136.989 959 122.01 958.998 110.155 958.029C98.3342 957.063 89.8821 955.152 82.6747 951.479L81.3127 954.152L79.9507 956.826C88.1449 961.001 97.4746 963.013 109.666 964.009C121.823 965.002 137.088 965 157.2 965V962ZM42 846.8H39C39 866.912 38.9977 882.177 39.9909 894.334C40.987 906.525 42.9993 915.855 47.1745 924.049L49.8475 922.687L52.5206 921.325C48.8482 914.118 46.9368 905.666 45.971 893.845C45.0023 881.99 45 867.011 45 846.8H42ZM81.3127 954.152L82.6747 951.479C69.6915 944.864 59.1358 934.309 52.5206 921.325L49.8475 922.687L47.1745 924.049C54.365 938.161 65.8386 949.635 79.9507 956.826L81.3127 954.152ZM866.8 962V965C886.912 965 902.177 965.002 914.334 964.009C926.525 963.013 935.855 961.001 944.049 956.826L942.687 954.152L941.325 951.479C934.118 955.152 925.666 957.063 913.845 958.029C901.99 958.998 887.011 959 866.8 959V962ZM982 846.8H979C979 867.011 978.998 881.99 978.029 893.845C977.063 905.666 975.152 914.118 971.479 921.325L974.152 922.687L976.826 924.049C981.001 915.855 983.013 906.525 984.009 894.334C985.002 882.177 985 866.912 985 846.8H982ZM942.687 954.152L944.049 956.826C958.161 949.635 969.635 938.161 976.826 924.049L974.152 922.687L971.479 921.325C964.864 934.309 954.309 944.864 941.325 951.479L942.687 954.152ZM81.3127 906.152L84.0366 900.806V900.806L81.3127 906.152ZM49.8475 874.687L55.1936 871.963V871.963L49.8475 874.687ZM974.152 874.687L968.806 871.963V871.963L974.152 874.687ZM942.687 906.152L939.963 900.806V900.806L942.687 906.152ZM81.3127 131.848L84.0366 137.194V137.194L81.3127 131.848ZM49.8475 163.313L55.1936 166.037V166.037L49.8475 163.313ZM974.152 237.313L979.498 234.589V234.589L974.152 237.313ZM942.687 205.848L939.963 211.194V211.194L942.687 205.848ZM866.8 914V908H157.2V914V920H866.8V914ZM42 798.8H48V239.2H42H36V798.8H42ZM157.2 914V908C136.939 908 122.104 907.995 110.399 907.039C98.764 906.088 90.7506 904.227 84.0366 900.806L81.3127 906.152L78.5887 911.499C87.2764 915.925 97.0448 917.988 109.422 918.999C121.729 920.005 137.137 920 157.2 920V914ZM42 798.8H36C36 818.863 35.9953 834.271 37.0009 846.578C38.0121 858.955 40.0749 868.724 44.5015 877.411L49.8475 874.687L55.1936 871.963C51.7726 865.249 49.9116 857.236 48.961 845.601C48.0047 833.896 48 819.061 48 798.8H42ZM81.3127 906.152L84.0366 900.806C71.6179 894.479 61.5212 884.382 55.1936 871.963L49.8475 874.687L44.5015 877.411C51.9796 892.088 63.9121 904.02 78.5887 911.499L81.3127 906.152ZM982 798.8H976C976 819.061 975.995 833.896 975.039 845.601C974.088 857.236 972.227 865.249 968.806 871.963L974.152 874.687L979.499 877.411C983.925 868.724 985.988 858.955 986.999 846.578C988.005 834.271 988 818.863 988 798.8H982ZM866.8 914V920C886.863 920 902.271 920.005 914.578 918.999C926.955 917.988 936.724 915.925 945.411 911.499L942.687 906.152L939.963 900.806C933.249 904.227 925.236 906.088 913.601 907.039C901.896 907.995 887.061 908 866.8 908V914ZM974.152 874.687L968.806 871.963C962.479 884.382 952.382 894.479 939.963 900.806L942.687 906.152L945.411 911.499C960.088 904.02 972.02 892.088 979.499 877.411L974.152 874.687ZM157.2 124V118C137.137 118 121.729 117.995 109.422 119.001C97.0448 120.012 87.2764 122.075 78.5887 126.501L81.3127 131.848L84.0366 137.194C90.7506 133.773 98.764 131.912 110.399 130.961C122.104 130.005 136.939 130 157.2 130V124ZM42 239.2H48C48 218.939 48.0047 204.104 48.961 192.399C49.9116 180.764 51.7726 172.751 55.1936 166.037L49.8475 163.313L44.5015 160.589C40.0749 169.276 38.0121 179.045 37.0009 191.422C35.9953 203.729 36 219.137 36 239.2H42ZM81.3127 131.848L78.5887 126.501C63.9121 133.98 51.9796 145.912 44.5015 160.589L49.8475 163.313L55.1936 166.037C61.5212 153.618 71.6179 143.521 84.0366 137.194L81.3127 131.848ZM982 313.2H988C988 293.137 988.005 277.729 986.999 265.422C985.988 253.045 983.925 243.276 979.498 234.589L974.152 237.313L968.806 240.037C972.227 246.751 974.088 254.764 975.039 266.399C975.995 278.104 976 292.939 976 313.2H982ZM866.8 198V204C887.061 204 901.896 204.005 913.601 204.961C925.236 205.912 933.249 207.773 939.963 211.194L942.687 205.848L945.411 200.501C936.724 196.075 926.955 194.012 914.578 193.001C902.271 191.995 886.863 192 866.8 192V198ZM974.152 237.313L979.498 234.589C972.02 219.912 960.088 207.98 945.411 200.501L942.687 205.848L939.963 211.194C952.382 217.521 962.479 227.618 968.806 240.037L974.152 237.313ZM982 798.8H988V313.2H982H976V798.8H982ZM401.5 175.5L397.872 180.279C426.45 201.977 455.574 204 477.5 204V198V192C456.426 192 430.55 190.023 405.128 170.721L401.5 175.5ZM369 150.5L372.666 145.75C358.231 134.607 346.921 127.566 335.785 123.383C324.542 119.161 313.875 118 301 118V124V130C313.091 130 322.174 131.089 331.565 134.617C341.062 138.184 351.269 144.393 365.334 155.25L369 150.5ZM401.5 175.5L405.128 170.721C378.059 150.169 401.424 167.949 372.666 145.75L369 150.5L365.334 155.25C393.576 177.051 370.941 159.831 397.872 180.279L401.5 175.5ZM866.8 198V192H477.5V198V204H866.8V198ZM301 124V118H157.2V124V130H301V124Z" fill="url(#paint1_linear_1_64)" fill-opacity="0.07" mask="url(#stroke1_1_64)"/>
</mask>
<g mask="url(#mask0_1_64)">
<use xlink:href="#stroke2_1_64" fill="url(#paint2_linear_1_64)"/>
<mask id="stroke3_1_64" fill="white">
<use xlink:href="#stroke2_1_64"/>
</mask>
<path d="M81.3127 954.152L82.6747 951.479L81.3127 954.152ZM942.687 954.152L941.325 951.479L942.687 954.152ZM974.152 922.687L976.826 924.049L974.152 922.687ZM866.8 962V959H157.2V962V965H866.8V962ZM42 846.8H45V246H42H39V846.8H42ZM157.2 124V127H301V124V121H157.2V124ZM982 313.2H979V846.8H982H985V313.2H982ZM477.5 198V201H866.8V198V195H477.5V198ZM157.2 962V959C136.989 959 122.01 958.998 110.155 958.029C98.3342 957.063 89.8821 955.152 82.6747 951.479L81.3127 954.152L79.9507 956.826C88.1449 961.001 97.4746 963.013 109.666 964.009C121.823 965.002 137.088 965 157.2 965V962ZM42 846.8H39C39 866.912 38.9977 882.177 39.9909 894.334C40.987 906.525 42.9993 915.855 47.1745 924.049L49.8475 922.687L52.5206 921.325C48.8482 914.118 46.9368 905.666 45.971 893.845C45.0023 881.99 45 867.011 45 846.8H42ZM81.3127 954.152L82.6747 951.479C69.6915 944.864 59.1358 934.309 52.5206 921.325L49.8475 922.687L47.1745 924.049C54.365 938.161 65.8386 949.635 79.9507 956.826L81.3127 954.152ZM866.8 962V965C886.912 965 902.177 965.002 914.334 964.009C926.525 963.013 935.855 961.001 944.049 956.826L942.687 954.152L941.325 951.479C934.118 955.152 925.666 957.063 913.845 958.029C901.99 958.998 887.011 959 866.8 959V962ZM982 846.8H979C979 867.011 978.998 881.99 978.029 893.845C977.063 905.666 975.152 914.118 971.479 921.325L974.152 922.687L976.826 924.049C981.001 915.855 983.013 906.525 984.009 894.334C985.002 882.177 985 866.912 985 846.8H982ZM942.687 954.152L944.049 956.826C958.161 949.635 969.635 938.161 976.826 924.049L974.152 922.687L971.479 921.325C964.864 934.309 954.309 944.864 941.325 951.479L942.687 954.152ZM81.3127 906.152L84.0366 900.806V900.806L81.3127 906.152ZM49.8475 874.687L55.1936 871.963V871.963L49.8475 874.687ZM974.152 874.687L968.806 871.963V871.963L974.152 874.687ZM942.687 906.152L939.963 900.806V900.806L942.687 906.152ZM81.3127 131.848L84.0366 137.194V137.194L81.3127 131.848ZM49.8475 163.313L55.1936 166.037V166.037L49.8475 163.313ZM974.152 237.313L979.498 234.589V234.589L974.152 237.313ZM942.687 205.848L939.963 211.194V211.194L942.687 205.848ZM866.8 914V908H157.2V914V920H866.8V914ZM42 798.8H48V239.2H42H36V798.8H42ZM157.2 914V908C136.939 908 122.104 907.995 110.399 907.039C98.764 906.088 90.7506 904.227 84.0366 900.806L81.3127 906.152L78.5887 911.499C87.2764 915.925 97.0448 917.988 109.422 918.999C121.729 920.005 137.137 920 157.2 920V914ZM42 798.8H36C36 818.863 35.9953 834.271 37.0009 846.578C38.0121 858.955 40.0749 868.724 44.5015 877.411L49.8475 874.687L55.1936 871.963C51.7726 865.249 49.9116 857.236 48.961 845.601C48.0047 833.896 48 819.061 48 798.8H42ZM81.3127 906.152L84.0366 900.806C71.6179 894.479 61.5212 884.382 55.1936 871.963L49.8475 874.687L44.5015 877.411C51.9796 892.088 63.9121 904.02 78.5887 911.499L81.3127 906.152ZM982 798.8H976C976 819.061 975.995 833.896 975.039 845.601C974.088 857.236 972.227 865.249 968.806 871.963L974.152 874.687L979.499 877.411C983.925 868.724 985.988 858.955 986.999 846.578C988.005 834.271 988 818.863 988 798.8H982ZM866.8 914V920C886.863 920 902.271 920.005 914.578 918.999C926.955 917.988 936.724 915.925 945.411 911.499L942.687 906.152L939.963 900.806C933.249 904.227 925.236 906.088 913.601 907.039C901.896 907.995 887.061 908 866.8 908V914ZM974.152 874.687L968.806 871.963C962.479 884.382 952.382 894.479 939.963 900.806L942.687 906.152L945.411 911.499C960.088 904.02 972.02 892.088 979.499 877.411L974.152 874.687ZM157.2 124V118C137.137 118 121.729 117.995 109.422 119.001C97.0448 120.012 87.2764 122.075 78.5887 126.501L81.3127 131.848L84.0366 137.194C90.7506 133.773 98.764 131.912 110.399 130.961C122.104 130.005 136.939 130 157.2 130V124ZM42 239.2H48C48 218.939 48.0047 204.104 48.961 192.399C49.9116 180.764 51.7726 172.751 55.1936 166.037L49.8475 163.313L44.5015 160.589C40.0749 169.276 38.0121 179.045 37.0009 191.422C35.9953 203.729 36 219.137 36 239.2H42ZM81.3127 131.848L78.5887 126.501C63.9121 133.98 51.9796 145.912 44.5015 160.589L49.8475 163.313L55.1936 166.037C61.5212 153.618 71.6179 143.521 84.0366 137.194L81.3127 131.848ZM982 313.2H988C988 293.137 988.005 277.729 986.999 265.422C985.988 253.045 983.925 243.276 979.498 234.589L974.152 237.313L968.806 240.037C972.227 246.751 974.088 254.764 975.039 266.399C975.995 278.104 976 292.939 976 313.2H982ZM866.8 198V204C887.061 204 901.896 204.005 913.601 204.961C925.236 205.912 933.249 207.773 939.963 211.194L942.687 205.848L945.411 200.501C936.724 196.075 926.955 194.012 914.578 193.001C902.271 191.995 886.863 192 866.8 192V198ZM974.152 237.313L979.498 234.589C972.02 219.912 960.088 207.98 945.411 200.501L942.687 205.848L939.963 211.194C952.382 217.521 962.479 227.618 968.806 240.037L974.152 237.313ZM982 798.8H988V313.2H982H976V798.8H982ZM401.5 175.5L397.872 180.279C426.45 201.977 455.574 204 477.5 204V198V192C456.426 192 430.55 190.023 405.128 170.721L401.5 175.5ZM369 150.5L372.666 145.75C358.231 134.607 346.921 127.566 335.785 123.383C324.542 119.161 313.875 118 301 118V124V130C313.091 130 322.174 131.089 331.565 134.617C341.062 138.184 351.269 144.393 365.334 155.25L369 150.5ZM401.5 175.5L405.128 170.721C378.059 150.169 401.424 167.949 372.666 145.75L369 150.5L365.334 155.25C393.576 177.051 370.941 159.831 397.872 180.279L401.5 175.5ZM866.8 198V192H477.5V198V204H866.8V198ZM301 124V118H157.2V124V130H301V124Z" fill="url(#paint3_linear_1_64)" fill-opacity="0.07" mask="url(#stroke3_1_64)"/>
<g filter="url(#filter0_dii_1_64)">
<path d="M42 373.2C42 332.876 42 312.714 49.8475 297.313C56.7504 283.765 67.765 272.75 81.3127 265.848C96.7143 258 116.876 258 157.2 258H866.8C907.124 258 927.286 258 942.687 265.848C956.235 272.75 967.25 283.765 974.152 297.313C982 312.714 982 332.876 982 373.2V798.8C982 839.124 982 859.286 974.152 874.687C967.25 888.235 956.235 899.25 942.687 906.152C927.286 914 907.124 914 866.8 914H157.2C116.876 914 96.7143 914 81.3127 906.152C67.765 899.25 56.7504 888.235 49.8475 874.687C42 859.286 42 839.124 42 798.8V373.2Z" fill="url(#paint4_linear_1_64)"/>
</g>
</g>
<defs>
<filter id="filter0_dii_1_64" x="-22" y="178" width="1068" height="784" filterUnits="userSpaceOnUse" color-interpolation-filters="sRGB">
<feFlood flood-opacity="0" result="BackgroundImageFix"/>
<feColorMatrix in="SourceAlpha" type="matrix" values="0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 127 0" result="hardAlpha"/>
<feOffset dy="-16"/>
<feGaussianBlur stdDeviation="32"/>
<feComposite in2="hardAlpha" operator="out"/>
<feColorMatrix type="matrix" values="0 0 0 0 1 0 0 0 0 0.820333 0 0 0 0 0.183333 0 0 0 1 0"/>
<feBlend mode="multiply" in2="BackgroundImageFix" result="effect1_dropShadow_1_64"/>
<feBlend mode="normal" in="SourceGraphic" in2="effect1_dropShadow_1_64" result="shape"/>
<feColorMatrix in="SourceAlpha" type="matrix" values="0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 127 0" result="hardAlpha"/>
<feOffset dy="-32"/>
<feGaussianBlur stdDeviation="64"/>
<feComposite in2="hardAlpha" operator="arithmetic" k2="-1" k3="1"/>
<feColorMatrix type="matrix" values="0 0 0 0 0.716667 0 0 0 0 0.565257 0 0 0 0 0.0209028 0 0 0 0.5 0"/>
<feBlend mode="multiply" in2="shape" result="effect2_innerShadow_1_64"/>
<feColorMatrix in="SourceAlpha" type="matrix" values="0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 127 0" result="hardAlpha"/>
<feOffset dy="6"/>
<feGaussianBlur stdDeviation="4"/>
<feComposite in2="hardAlpha" operator="arithmetic" k2="-1" k3="1"/>
<feColorMatrix type="matrix" values="0 0 0 0 1 0 0 0 0 1 0 0 0 0 1 0 0 0 0.3 0"/>
<feBlend mode="normal" in2="effect2_innerShadow_1_64" result="effect3_innerShadow_1_64"/>
</filter>
<linearGradient id="paint0_linear_1_64" x1="512" y1="172" x2="512" y2="962" gradientUnits="userSpaceOnUse">
<stop stop-color="#5BB1E0"/>
<stop offset="0.229272" stop-color="#0591DE"/>
</linearGradient>
<linearGradient id="paint1_linear_1_64" x1="512" y1="244.5" x2="512" y2="310.5" gradientUnits="userSpaceOnUse">
<stop stop-color="#003C5C"/>
<stop offset="1" stop-color="#003C5C" stop-opacity="0"/>
</linearGradient>
<linearGradient id="paint2_linear_1_64" x1="512" y1="124" x2="512" y2="962" gradientUnits="userSpaceOnUse">
<stop stop-color="#DDB41F"/>
<stop offset="0.229272" stop-color="#CFA510"/>
</linearGradient>
<linearGradient id="paint3_linear_1_64" x1="512" y1="219" x2="512" y2="310.5" gradientUnits="userSpaceOnUse">
<stop stop-color="#2E2E2E"/>
<stop offset="1" stop-color="#303030" stop-opacity="0"/>
</linearGradient>
<linearGradient id="paint4_linear_1_64" x1="512" y1="258" x2="512" y2="914" gradientUnits="userSpaceOnUse">
<stop stop-color="#FCDB65"/>
<stop offset="1" stop-color="#FFD53E"/>
</linearGradient>
<path id="stroke0_1_64" d="M157.2 914H866.8C907.124 914 927.286 914 942.687 906.152C956.235 899.25 967.25 888.235 974.152 874.687C982 859.286 982 839.124 982 798.8V313.2C982 272.876 982 252.714 974.152 237.313C967.25 223.765 956.235 212.75 942.687 205.848C927.286 198 907.124 198 866.8 198H477.5C456 198 428.5 196 401.5 175.5C374.5 155 397.5 172.5 369 150.5C340.5 128.5 325.966 124 301 124H157.2C116.876 124 96.7143 124 81.3127 131.848C67.765 138.75 56.7504 149.765 49.8475 163.313C42 178.714 42 198.876 42 239.2V798.8C42 839.124 42 859.286 49.8475 874.687C56.7504 888.235 67.765 899.25 81.3127 906.152C96.7143 914 116.876 914 157.2 914Z"/>
<path id="stroke2_1_64" d="M157.2 914H866.8C907.124 914 927.286 914 942.687 906.152C956.235 899.25 967.25 888.235 974.152 874.687C982 859.286 982 839.124 982 798.8V313.2C982 272.876 982 252.714 974.152 237.313C967.25 223.765 956.235 212.75 942.687 205.848C927.286 198 907.124 198 866.8 198H477.5C456 198 428.5 196 401.5 175.5C374.5 155 397.5 172.5 369 150.5C340.5 128.5 325.966 124 301 124H157.2C116.876 124 96.7143 124 81.3127 131.848C67.765 138.75 56.7504 149.765 49.8475 163.313C42 178.714 42 198.876 42 239.2V798.8C42 839.124 42 859.286 49.8475 874.687C56.7504 888.235 67.765 899.25 81.3127 906.152C96.7143 914 116.876 914 157.2 914Z"/>
</defs>
</svg>
`;

// src/cloudview/client/src/pages/browser.jsx
function BrowserPage(props) {
  const {
    location,
    error,
    entries,
    listStale,
    groups,
    setEntries,
    hideSelection,
    selectedPath,
    setSelectedPath,
    setHideSelection,
    typeSearchRef,
    navigate,
    openEntry,
    routeUrl: routeUrl2,
    retryPreview: retryPreview2,
    logoutPointerRef,
    logout: logout2
  } = props;
  return /* @__PURE__ */ h2("section", { class: "browser" }, /* @__PURE__ */ h2("div", { id: "location" }, location), /* @__PURE__ */ h2("div", { id: "error", role: "alert" }, error), /* @__PURE__ */ h2("div", { id: "entries", class: !hideSelection && selectedPath ? "has-selection" : "" }, listStale && entries.length === 0 && /* @__PURE__ */ h2("p", { role: "status" }, "Loading directory\u2026"), groups.map((group) => /* @__PURE__ */ h2("section", { class: "entry-group", key: group.title }, /* @__PURE__ */ h2("h2", { class: "group-title" }, group.title, " \xB7 ", group.entries.length), /* @__PURE__ */ h2("ul", { class: group.title === "Folders" ? "entry-grid folder-list" : "entry-grid" }, group.entries.map((entry) => {
    const isVideo = entry.is_video;
    const previewUrl = entry.preview_path ? `/api/image?path=${encodeURIComponent(entry.preview_path)}${entry.is_image ? "&size=thumbnail" : ""}` : "";
    const previewReady = entry.preview_status ? entry.preview_status === "ready" : entry.status === "ready";
    const preview = [
      /* @__PURE__ */ h2(
        "span",
        {
          class: "placeholder",
          "aria-hidden": "true",
          dangerouslySetInnerHTML: { __html: entry.is_dir ? IconFolder : entry.is_image ? "\u{1F5BC}\uFE0F" : isVideo ? "\u{1F3AC}" : "\u{1F4C4}" }
        }
      ),
      entry.preview_path && /* @__PURE__ */ h2(
        "img",
        {
          src: previewUrl,
          alt: entry.label,
          loading: "lazy",
          onError: (event) => {
            event.currentTarget.parentElement.classList.remove("has-image");
            const statusKey = entry.is_image ? "status" : "preview_status";
            const progressKey = entry.is_image ? "progress" : "preview_progress";
            setEntries((current) => current.map((item) => item.path === entry.path ? { ...item, [statusKey]: "downloading", [progressKey]: item[progressKey] || 0 } : item));
            retryPreview2(event, previewUrl);
          },
          onLoad: (event) => {
            event.currentTarget.dataset.retries = "0";
            event.currentTarget.parentElement.classList.add("has-image");
          }
        }
      )
    ];
    const active = (status) => ["queued", "downloading", "decrypting"].includes(status);
    const failed = entry.status === "failed" || entry.preview_status === "failed";
    const pending = active(entry.status) || active(entry.preview_status) || failed;
    const progress = entry.preview_path && !previewReady ? entry.preview_progress : entry.progress;
    const downloadState = failed ? "Download failed" : entry.status === "decrypting" || entry.preview_status === "decrypting" ? "Decrypting\u2026" : entry.status === "queued" || entry.preview_status === "queued" ? "Waiting to download\u2026" : `Downloading\u2026 ${progress || 0}%`;
    const selected = !hideSelection && selectedPath === entry.path;
    return /* @__PURE__ */ h2("li", { class: "card", key: entry.path }, /* @__PURE__ */ h2(
      "a",
      {
        class: `${entry.is_dir ? "entry folder-entry" : "entry"}${selected ? " selected" : ""}`,
        href: routeUrl2(entry.path),
        title: entry.is_dir ? entry.label : entry.name,
        "aria-label": `${selected ? "Selected" : "Select"} ${entry.is_dir ? "folder" : "file"}: ${entry.label}`,
        "aria-pressed": selected,
        "data-entry-path": entry.path,
        "data-entry-label": entry.label,
        onClick: (event) => {
          if (event.button !== 0) return;
          if (event.shiftKey) {
            event.preventDefault();
            typeSearchRef.current = { text: "", time: 0 };
            setSelectedPath(entry.path);
            setHideSelection(false);
            return;
          }
          if (event.metaKey || event.ctrlKey || event.altKey) return;
          event.preventDefault();
          typeSearchRef.current = { text: "", time: 0 };
          if (entry.is_dir) navigate(entry.path);
          else openEntry(entry);
        }
      },
      /* @__PURE__ */ h2("span", { class: "preview" }, preview, pending && /* @__PURE__ */ h2("span", { class: "download-state", role: "status" }, /* @__PURE__ */ h2("span", { class: "spinner", "aria-hidden": "true" }), downloadState)),
      entry.is_dir && /* @__PURE__ */ h2("span", { class: "entry-label" }, entry.label)
    ));
  }))))), /* @__PURE__ */ h2("div", { id: "logout" }, /* @__PURE__ */ h2(
    "button",
    {
      type: "button",
      "aria-label": "Log out",
      title: "Log out",
      onPointerDown: (event) => {
        if (event.pointerType !== "touch") return;
        logoutPointerRef.current = true;
        window.setTimeout(() => {
          logoutPointerRef.current = false;
        }, 750);
        logout2();
      },
      onClick: () => {
        if (logoutPointerRef.current) return;
        logout2();
      }
    },
    "\u23FC"
  )));
}

// src/cloudview/client/src/pages/preview.jsx
import { h as h3 } from "https://esm.sh/preact@10.26.4";
function PreviewPage(props) {
  const {
    openedImage,
    videoUrl,
    videoLoading,
    videoProgress,
    fullscreenStatus,
    fullscreenImageRef,
    retryPreview: retryPreview2,
    loadVideo,
    setEntries,
    setOpenedImage,
    closePreview,
    stepMedia,
    previewTouchStartRef,
    normalViewportScaleRef,
    error
  } = props;
  return /* @__PURE__ */ h3(
    "div",
    {
      class: "fullscreen",
      role: "dialog",
      "aria-modal": "true",
      "aria-label": openedImage.label,
      onClick: (event) => {
        if (event.target === event.currentTarget) closePreview();
      },
      onTouchStart: (event) => {
        previewTouchStartRef.current = window.visualViewport?.scale > normalViewportScaleRef.current + 0.01 || event.touches.length !== 1 ? null : { x: event.touches[0].clientX, y: event.touches[0].clientY };
      },
      onTouchCancel: () => {
        previewTouchStartRef.current = null;
      },
      onTouchEnd: (event) => {
        const start = previewTouchStartRef.current;
        previewTouchStartRef.current = null;
        if (!start || event.changedTouches.length !== 1 || window.visualViewport?.scale > normalViewportScaleRef.current + 0.01) return;
        const dx = event.changedTouches[0].clientX - start.x;
        const dy = event.changedTouches[0].clientY - start.y;
        if (dy > 80 && dy > Math.abs(dx) * 1.25) {
          closePreview();
          return;
        }
        if (Math.abs(dx) >= 48 && Math.abs(dx) > Math.abs(dy) * 1.25) {
          stepMedia(dx < 0 ? 1 : -1);
        }
      }
    },
    openedImage.is_video ? videoUrl ? /* @__PURE__ */ h3("video", { class: "video-stage", src: videoUrl, autoPlay: true, controls: true, playsInline: true }) : /* @__PURE__ */ h3("div", { class: "video-stage" }, openedImage.preview_path && openedImage.preview_status === "ready" ? /* @__PURE__ */ h3(
      "img",
      {
        ref: fullscreenImageRef,
        src: `/api/image?path=${encodeURIComponent(openedImage.preview_path)}`,
        alt: openedImage.label,
        onError: (event) => retryPreview2(event, `/api/image?path=${encodeURIComponent(openedImage.preview_path)}`)
      }
    ) : openedImage.preview_status === "failed" ? /* @__PURE__ */ h3("span", { class: "video-error", role: "alert" }, openedImage.preview_error || "Could not load video preview") : openedImage.preview_path ? /* @__PURE__ */ h3("span", { class: "download-state", role: "status" }, /* @__PURE__ */ h3("span", { class: "spinner", "aria-hidden": "true" }), "Loading preview\u2026") : /* @__PURE__ */ h3("span", { class: "placeholder", "aria-hidden": "true" }, "\u{1F3AC}"), videoLoading && /* @__PURE__ */ h3("span", { class: "download-state", role: "status" }, /* @__PURE__ */ h3("span", { class: "spinner", "aria-hidden": "true" }), "Loading video\u2026 ", videoProgress, "%"), !videoLoading && (!openedImage.preview_path || ["ready", "failed"].includes(openedImage.preview_status)) && /* @__PURE__ */ h3(
      "button",
      {
        class: "play",
        type: "button",
        "aria-label": "Play video",
        onClick: () => loadVideo(openedImage)
      },
      /* @__PURE__ */ h3("svg", { class: "progress-ring", viewBox: "0 0 100 100", "aria-hidden": "true" }, /* @__PURE__ */ h3("circle", { class: "progress-track", cx: "50", cy: "50", r: "45" }), /* @__PURE__ */ h3(
        "circle",
        {
          class: "progress-value",
          cx: "50",
          cy: "50",
          r: "45",
          "stroke-dashoffset": 283 - 2.83 * videoProgress
        }
      )),
      "\u25B6"
    ), error && /* @__PURE__ */ h3("div", { class: "video-error", role: "alert" }, error)) : fullscreenStatus === "failed" ? /* @__PURE__ */ h3("div", { class: "download-state", role: "alert" }, openedImage.preview_error || openedImage.error || "Could not load preview") : openedImage.preview_path ? /* @__PURE__ */ h3("div", { class: "fullscreen-image" }, /* @__PURE__ */ h3(
      "img",
      {
        ref: fullscreenImageRef,
        src: `/api/image?path=${encodeURIComponent(openedImage.preview_path)}`,
        alt: openedImage.label,
        onError: (event) => {
          const statusKey = "preview_status";
          setEntries((current) => current.map((item) => item.path === openedImage.path ? { ...item, [statusKey]: "downloading" } : item));
          setOpenedImage((current) => current?.path === openedImage.path ? { ...current, [statusKey]: "downloading" } : current);
          retryPreview2(event, `/api/image?path=${encodeURIComponent(openedImage.preview_path)}`);
        }
      }
    ), fullscreenStatus && fullscreenStatus !== "ready" && /* @__PURE__ */ h3("div", { class: "download-state", role: "status" }, /* @__PURE__ */ h3("span", { class: "spinner", "aria-hidden": "true" }), openedImage.preview_status === "decrypting" ? "Decrypting preview\u2026" : `Loading preview\u2026 ${openedImage.preview_progress ?? openedImage.progress ?? 0}%`)) : /* @__PURE__ */ h3("div", { class: "fullscreen-image" }, /* @__PURE__ */ h3("span", { class: "placeholder", "aria-hidden": "true" }, "\u{1F4C4}"), /* @__PURE__ */ h3("div", null, openedImage.label))
  );
}

// src/cloudview/client/src/pages/disconnected.jsx
import { h as h4 } from "https://esm.sh/preact@10.26.4";
function DisconnectedPage() {
  return /* @__PURE__ */ h4("main", { class: "disconnected" }, "DISCONNECTED");
}

// src/cloudview/client/src/app.jsx
import { useEffect as useEffect5, useRef as useRef6, useState as useState4 } from "https://esm.sh/preact@10.26.4/hooks";

// src/cloudview/client/src/hooks/use-session.js
import { useEffect, useRef, useState } from "https://esm.sh/preact@10.26.4/hooks";

// src/cloudview/client/src/api.js
var pendingRequests = /* @__PURE__ */ new Set();
function request(url, options = {}) {
  const controller = new AbortController();
  const parentSignal = options.signal;
  const abortFromParent = () => controller.abort(parentSignal.reason);
  if (parentSignal?.aborted) abortFromParent();
  else parentSignal?.addEventListener("abort", abortFromParent, { once: true });
  pendingRequests.add(controller);
  return fetch(url, { ...options, signal: controller.signal }).finally(() => {
    pendingRequests.delete(controller);
    parentSignal?.removeEventListener("abort", abortFromParent);
  });
}
function abortPendingRequests() {
  for (const controller of pendingRequests) controller.abort();
  pendingRequests.clear();
}
function queryPath(path) {
  return encodeURIComponent(path);
}
function session() {
  return request("/api/session", { cache: "no-store" });
}
function listDirectory(path, { cached = false } = {}) {
  const cacheParam = cached ? "&cached=true" : "";
  return request(`/api/list?path=${queryPath(path)}${cacheParam}`);
}
function downloadStatus(path) {
  return request(`/api/status?path=${queryPath(path)}`);
}
function unlock(password) {
  return request("/api/unlock", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ password })
  });
}
function logout() {
  return request("/logout", { method: "POST", priority: "high" });
}
function openInFinder(path) {
  return request(`/api/open-in-finder?path=${queryPath(path)}`, { method: "POST" });
}
function startVideo(path, signal) {
  return request(`/api/video/jobs?path=${queryPath(path)}`, { method: "POST", signal });
}
function videoJob(jobId, signal) {
  return request(`/api/video/jobs/${encodeURIComponent(jobId)}`, { signal });
}

// src/cloudview/client/src/hooks/use-session.js
function useSession({ onLock, onLogout }) {
  const [unlocked, setUnlocked] = useState(false);
  const [sessionChecked, setSessionChecked] = useState(false);
  const [password, setPassword] = useState("");
  const [unlocking, setUnlocking] = useState(false);
  const [unlockError, setUnlockError] = useState("");
  const [unlockSuccess, setUnlockSuccess] = useState("");
  const [shake, setShake] = useState(false);
  const logoutInProgressRef = useRef(false);
  const sessionChannelRef = useRef(null);
  const lockSessionRef = useRef(null);
  const onLockRef = useRef(onLock);
  const onLogoutRef = useRef(onLogout);
  onLockRef.current = onLock;
  onLogoutRef.current = onLogout;
  function triggerError() {
    setUnlockError(true);
    setShake(true);
    setTimeout(() => setShake(false), 350);
  }
  function lockSession() {
    logoutInProgressRef.current = false;
    setUnlocked(false);
    setPassword("");
    setUnlockError("");
    setUnlockSuccess("");
    setUnlocking(false);
    onLockRef.current?.();
  }
  lockSessionRef.current = lockSession;
  function logout2() {
    if (logoutInProgressRef.current) return;
    logoutInProgressRef.current = true;
    onLogoutRef.current?.();
    sessionChannelRef.current?.postMessage({ type: "logout" });
    lockSession();
    abortPendingRequests();
    logout().catch(() => {
    });
    window.setTimeout(() => window.location.reload(), 0);
  }
  async function submitPassword(event) {
    event.preventDefault();
    setUnlockError("");
    setUnlocking(true);
    try {
      const response = await unlock(password);
      const data = await response.json();
      if (!response.ok) throw new Error(data.detail || "Could not unlock service files");
      setUnlockSuccess(true);
      setTimeout(() => setUnlocked(true), 600);
    } catch (err) {
      setUnlockError(err.message);
      triggerError();
    } finally {
      setUnlocking(false);
    }
  }
  useEffect(() => {
    let cancelled = false;
    session().then((response) => response.json()).then((session2) => {
      if (!cancelled && session2.unlocked) setUnlocked(true);
    }).catch(() => {
    }).finally(() => {
      if (!cancelled) setSessionChecked(true);
    });
    return () => {
      cancelled = true;
    };
  }, []);
  useEffect(() => {
    if (!("BroadcastChannel" in window)) return;
    const channel = new BroadcastChannel("service-session");
    sessionChannelRef.current = channel;
    channel.onmessage = (event) => {
      if (event.data?.type === "logout") lockSessionRef.current?.();
    };
    return () => {
      channel.close();
      if (sessionChannelRef.current === channel) sessionChannelRef.current = null;
    };
  }, []);
  useEffect(() => {
    if (!unlocked) return;
    let active = true;
    let checking = false;
    const checkSession = async () => {
      if (checking) return;
      checking = true;
      try {
        const response = await session();
        const session2 = await response.json();
        if (active && response.ok && !session2.unlocked) lockSessionRef.current?.();
      } catch (_) {
      } finally {
        checking = false;
      }
    };
    const timer = window.setInterval(checkSession, 1e3);
    return () => {
      active = false;
      window.clearInterval(timer);
    };
  }, [unlocked]);
  return {
    unlocked,
    sessionChecked,
    password,
    setPassword,
    unlocking,
    unlockError,
    setUnlockError,
    unlockSuccess,
    shake,
    submitPassword,
    lockSession,
    logout: logout2
  };
}

// src/cloudview/client/src/hooks/use-directory.js
import { useEffect as useEffect2, useRef as useRef2, useState as useState2 } from "https://esm.sh/preact@10.26.4/hooks";

// src/cloudview/client/src/utils.js
function readRoute() {
  return {
    path: window.location.pathname.split("/").filter(Boolean).map(decodeURIComponent).join("/")
  };
}
function routeUrl(path) {
  const encodedPath = path.split("/").filter(Boolean).map(encodeURIComponent).join("/");
  return `/${encodedPath}`;
}
function parentPath(path) {
  return path.split("/").slice(0, -1).join("/");
}
function retryPreview(event, src) {
  const image = event.currentTarget;
  const retries = Number(image.dataset.retries || 0);
  window.setTimeout(() => {
    if (!image.isConnected) return;
    image.dataset.retries = String(retries + 1);
    image.src = `${src}&retry=${retries + 1}`;
  }, Math.min(500 * (retries + 1), 3e3));
}

// src/cloudview/client/src/hooks/use-directory.js
function useDirectory({ path, unlocked, openedImage, setOpenedImage, setError, selectedEntryRef }) {
  const [entries, setEntries] = useState2([]);
  const [listStale, setListStale] = useState2(false);
  const [location, setLocation] = useState2("/");
  const directoryPathRef = useRef2(null);
  const initialRoutePendingRef = useRef2(true);
  function reset() {
    directoryPathRef.current = null;
    setEntries([]);
    setListStale(false);
    setLocation("/");
  }
  useEffect2(() => {
    if (!unlocked) return;
    const selected = selectedEntryRef.current;
    if (selected?.path === path) {
      selectedEntryRef.current = null;
      setOpenedImage(selected);
      return;
    }
    if (directoryPathRef.current === path) {
      setOpenedImage(null);
      return;
    }
    let cancelled = false;
    const resolveInitialFile = initialRoutePendingRef.current;
    initialRoutePendingRef.current = false;
    const findInParent = async () => {
      if (!path) return null;
      const parent = parentPath(path);
      let response = await listDirectory(parent, { cached: true });
      let data = await response.json();
      let selected2 = data.entries?.find((entry) => entry.path === path);
      while (response.ok && data.loading && data.entries.length === 0 && !cancelled) {
        await new Promise((resolve) => window.setTimeout(resolve, 500));
        response = await listDirectory(parent, { cached: true });
        data = await response.json();
        selected2 = data.entries?.find((entry) => entry.path === path);
      }
      if (cancelled || !response.ok || data.inaccessible) return null;
      if (selected2 && !selected2.is_dir) return { type: "file", data, selected: selected2 };
      return null;
    };
    setError("");
    setOpenedImage(null);
    setEntries([]);
    setListStale(false);
    listDirectory(path).then(async (response) => {
      const data = await response.json();
      if (!response.ok) {
        const file = await findInParent();
        if (file) return file;
        throw new Error(data.detail || "Could not read directory");
      }
      if (resolveInitialFile) {
        const file = await findInParent();
        if (file) return file;
      }
      return { type: "directory", data };
    }).catch(async (error) => {
      if (!path) throw error;
      const file = await findInParent();
      if (file) return file;
      throw error;
    }).then((result) => {
      if (cancelled) return;
      directoryPathRef.current = result.type === "file" ? parentPath(path) : path;
      setLocation(result.data.display_path);
      setEntries(result.data.entries);
      setListStale(Boolean(result.data.stale));
      if (result.type === "file") setOpenedImage(result.selected);
    }).catch((err) => {
      if (cancelled) return;
      setError(err.message);
      setEntries([]);
      setListStale(false);
    });
    return () => {
      cancelled = true;
    };
  }, [path, unlocked]);
  useEffect2(() => {
    if (!unlocked) return;
    const pending = (status) => ["queued", "downloading", "decrypting"].includes(status);
    const hasPendingDownloads = entries.some((entry) => pending(entry.status) || pending(entry.preview_status));
    const hasDeferredPreviews = entries.some((entry) => !entry.is_dir && (entry.is_image || entry.is_video) && (entry.preview_status === "deferred" || entry.is_video && !entry.preview_path));
    if (!hasPendingDownloads && !listStale && !hasDeferredPreviews) return;
    const listPath = openedImage ? parentPath(path) : path;
    let cancelled = false;
    const timer = window.setTimeout(async () => {
      try {
        if (listStale || hasDeferredPreviews) {
          const response2 = await listDirectory(listPath, { cached: true });
          const data2 = await response2.json();
          if (cancelled) return;
          if (!response2.ok) {
            if (path) {
              const parent = parentPath(path);
              let parentResponse = await listDirectory(parent, { cached: true });
              let parentData = await parentResponse.json();
              while (parentResponse.ok && parentData.loading && !cancelled) {
                await new Promise((resolve) => window.setTimeout(resolve, 500));
                parentResponse = await listDirectory(parent, { cached: true });
                parentData = await parentResponse.json();
              }
              if (cancelled) return;
              if (parentResponse.ok) {
                const selected = parentData.entries.find((entry) => entry.path === path && !entry.is_dir);
                if (selected) {
                  directoryPathRef.current = parent;
                  setLocation(parentData.display_path);
                  setEntries(parentData.entries);
                  setListStale(Boolean(parentData.stale));
                  setOpenedImage(selected);
                  return;
                }
              }
            }
            setError(data2.detail || "Could not read directory");
            setListStale(false);
            return;
          }
          setEntries(data2.entries);
          setLocation(data2.display_path);
          setListStale(Boolean(data2.stale));
          setOpenedImage((current) => current ? data2.entries.find((item) => item.path === current.path) || current : current);
          return;
        }
        const response = await downloadStatus(listPath);
        if (!response.ok) return;
        const data = await response.json();
        if (cancelled) return;
        const applyStatus = (entry) => {
          const updated = { ...entry };
          const fileStatus = data.downloads[entry.path];
          if (fileStatus) Object.assign(updated, fileStatus);
          const previewStatus = entry.preview_path && data.downloads[entry.preview_path];
          if (previewStatus) {
            updated.preview_status = previewStatus.status;
            updated.preview_progress = previewStatus.progress;
            updated.preview_error = previewStatus.error;
          }
          return updated;
        };
        setEntries((current) => current.map(applyStatus));
        setOpenedImage((current) => current ? applyStatus(current) : current);
      } catch (_) {
      }
    }, hasDeferredPreviews ? 1500 : 500);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [entries, listStale, openedImage, path, unlocked]);
  return { entries, setEntries, listStale, location, reset };
}

// src/cloudview/client/src/hooks/use-navigation.js
import { useEffect as useEffect3, useRef as useRef3 } from "https://esm.sh/preact@10.26.4/hooks";
function useNavigation({
  route,
  setRoute,
  openedImage,
  setOpenedImage,
  setSelectedPath,
  setHideSelection,
  entries,
  unlocked,
  video,
  selectedEntryRef
}) {
  const path = route.path;
  const typeSearchRef = useRef3({ text: "", time: 0 });
  const returnScrollPathRef = useRef3(null);
  function navigate(nextPath, replace = false) {
    typeSearchRef.current = { text: "", time: 0 };
    video.reset();
    if (replace) window.history.replaceState({ serviceRoute: true }, "", routeUrl(nextPath));
    else window.history.pushState({ serviceRoute: true }, "", routeUrl(nextPath));
    setRoute({ path: nextPath });
    setSelectedPath(null);
    setHideSelection(false);
    setOpenedImage(null);
  }
  function openEntry(entry, replace = false) {
    typeSearchRef.current = { text: "", time: 0 };
    video.reset();
    if (replace) window.history.replaceState({ serviceRoute: true }, "", routeUrl(entry.path));
    else window.history.pushState({ serviceRoute: true }, "", routeUrl(entry.path));
    selectedEntryRef.current = entry;
    setRoute({ path: entry.path });
    setSelectedPath(entry.path);
    setHideSelection(false);
    setOpenedImage(entry);
  }
  function closePreview() {
    const selection = openedImage;
    returnScrollPathRef.current = selection?.path || null;
    video.close();
    document.activeElement?.blur?.();
    if (window.history.state?.serviceRoute) window.history.back();
    else navigate(parentPath(path));
    setSelectedPath(selection?.path || null);
    setHideSelection(true);
  }
  function stepMedia(direction) {
    if (!openedImage) return;
    const media = [
      ...entries.filter((entry) => entry.is_image),
      ...entries.filter((entry) => entry.is_video)
    ];
    const index = media.findIndex((entry) => entry.path === openedImage.path);
    if (index < 0 || media.length < 2) return;
    const next = media[(index + direction + media.length) % media.length];
    openEntry(next, true);
  }
  function reset() {
    video.reset();
    selectedEntryRef.current = null;
    setRoute({ path: "" });
    setSelectedPath(null);
    setHideSelection(false);
    setOpenedImage(null);
    window.history.replaceState({ serviceRoute: true }, "", routeUrl(""));
  }
  useEffect3(() => {
    const onPopState = () => {
      video.reset();
      setRoute(readRoute());
      setOpenedImage(null);
      setSelectedPath(returnScrollPathRef.current || null);
      setHideSelection(Boolean(returnScrollPathRef.current));
    };
    window.addEventListener("popstate", onPopState);
    return () => window.removeEventListener("popstate", onPopState);
  }, []);
  useEffect3(() => {
    if (openedImage || !returnScrollPathRef.current) return;
    const targetPath = returnScrollPathRef.current;
    returnScrollPathRef.current = null;
    const frame = window.requestAnimationFrame(() => {
      const selected = [...document.querySelectorAll("[data-entry-path]")].find((node) => node.dataset.entryPath === targetPath);
      selected?.scrollIntoView({ block: "nearest", inline: "nearest" });
    });
    return () => window.cancelAnimationFrame(frame);
  }, [openedImage, entries, path, unlocked]);
  return { path, navigate, openEntry, closePreview, stepMedia, reset, typeSearchRef };
}

// src/cloudview/client/src/hooks/use-keyboard-navigation.js
import { useEffect as useEffect4, useRef as useRef4 } from "https://esm.sh/preact@10.26.4/hooks";
function useKeyboardNavigation({
  unlocked,
  openedImage,
  logout: logout2,
  openInFinder: openInFinder2,
  closePreview,
  stepMedia,
  selectedPath,
  setSelectedPath,
  setHideSelection,
  entries,
  path,
  navigate,
  openEntry,
  typeSearchRef
}) {
  const keyboardCursorRef = useRef4(null);
  useEffect4(() => {
    const onKeyDown = (event) => {
      if (unlocked && event.ctrlKey && event.key.toLowerCase() === "c") {
        event.preventDefault();
        logout2();
        return;
      }
      if (event.metaKey && event.shiftKey && event.key.toLowerCase() === "o") {
        event.preventDefault();
        if (unlocked) openInFinder2();
        return;
      }
      if (openedImage) {
        if (event.key === "Escape") {
          event.preventDefault();
          closePreview();
          return;
        }
        if (event.key === "ArrowRight" || event.key === "ArrowLeft") {
          event.preventDefault();
          stepMedia(event.key === "ArrowRight" ? 1 : -1);
        }
      } else if (unlocked && !["INPUT", "TEXTAREA", "SELECT"].includes(event.target?.tagName)) {
        const nodes = [...document.querySelectorAll("[data-entry-path]")];
        const cursorPath = selectedPath || keyboardCursorRef.current;
        const selectedIndex = nodes.findIndex((node) => node.dataset.entryPath === cursorPath);
        const selectNode = (node) => {
          if (!node) return;
          keyboardCursorRef.current = node.dataset.entryPath;
          setSelectedPath(node.dataset.entryPath);
          setHideSelection(false);
          node.scrollIntoView({ block: "nearest", inline: "nearest" });
        };
        if (["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight"].includes(event.key)) {
          if (!nodes.length) return;
          typeSearchRef.current = { text: "", time: 0 };
          event.preventDefault();
          if (selectedIndex < 0) {
            selectNode(nodes[0]);
            return;
          }
          const current = nodes[selectedIndex];
          const list = current.closest("ul");
          const isGrid = list && !list.classList.contains("folder-list") && getComputedStyle(list).display === "grid";
          const horizontal = event.key === "ArrowLeft" || event.key === "ArrowRight";
          if (horizontal && !isGrid) return;
          const currentRect = current.getBoundingClientRect();
          const currentX = currentRect.left + currentRect.width / 2;
          const currentY = currentRect.top + currentRect.height / 2;
          const direction = {
            ArrowUp: [0, -1],
            ArrowDown: [0, 1],
            ArrowLeft: [-1, 0],
            ArrowRight: [1, 0]
          }[event.key];
          const candidates = nodes.map((node, index) => {
            if (index === selectedIndex) return null;
            const rect = node.getBoundingClientRect();
            const dx = rect.left + rect.width / 2 - currentX;
            const dy = rect.top + rect.height / 2 - currentY;
            const primary = horizontal ? dx * direction[0] : dy * direction[1];
            if (primary <= 0) return null;
            const secondary = horizontal ? Math.abs(dy) : Math.abs(dx);
            return { node, index, score: secondary * 1e3 + primary };
          }).filter(Boolean).sort((a, b) => a.score - b.score);
          const fallbackIndex = selectedIndex + (event.key === "ArrowRight" ? 1 : -1);
          selectNode(candidates[0]?.node || (horizontal && isGrid ? nodes[fallbackIndex] : null));
        } else if (event.key === "Enter") {
          const entry = entries.find((item) => item.path === selectedPath);
          if (!entry) return;
          typeSearchRef.current = { text: "", time: 0 };
          event.preventDefault();
          if (event.metaKey || event.ctrlKey) {
            window.open(routeUrl(entry.path), "_blank", "noopener,noreferrer");
          } else if (entry.is_dir) navigate(entry.path);
          else openEntry(entry);
        } else if (/^[a-z]$/i.test(event.key) && !event.altKey && !event.ctrlKey && !event.metaKey) {
          const letter = event.key.toLocaleLowerCase();
          const now = Date.now();
          const previous = typeSearchRef.current;
          let query = now - previous.time <= 1e3 ? previous.text + letter : letter;
          const findMatch = (value) => nodes.find((node) => (node.dataset.entryLabel || "").trim().toLocaleLowerCase().startsWith(value));
          let match = findMatch(query);
          if (!match && query.length > 1) {
            query = letter;
            match = findMatch(query);
          }
          typeSearchRef.current = { text: query, time: now };
          if (!match) return;
          event.preventDefault();
          selectNode(match);
        } else if (event.key === "Escape" && selectedPath) {
          event.preventDefault();
          typeSearchRef.current = { text: "", time: 0 };
          setSelectedPath(null);
          setHideSelection(false);
        } else if (event.key === "Escape" && path) {
          event.preventDefault();
          navigate(parentPath(path));
        }
      }
    };
    window.addEventListener("keydown", onKeyDown, true);
    return () => window.removeEventListener("keydown", onKeyDown, true);
  }, [
    openedImage,
    entries,
    path,
    selectedPath,
    unlocked,
    logout2,
    openInFinder2,
    closePreview,
    stepMedia,
    setSelectedPath,
    setHideSelection,
    navigate,
    openEntry,
    typeSearchRef
  ]);
}

// src/cloudview/client/src/hooks/use-video.js
import { useRef as useRef5, useState as useState3 } from "https://esm.sh/preact@10.26.4/hooks";
function useVideo({ setError }) {
  const [videoUrl, setVideoUrl] = useState3("");
  const [videoLoading, setVideoLoading] = useState3(false);
  const [videoProgress, setVideoProgress] = useState3(0);
  const controllerRef = useRef5(null);
  function abort() {
    controllerRef.current?.abort();
    controllerRef.current = null;
  }
  function reset() {
    abort();
    setVideoUrl("");
    setVideoLoading(false);
    setVideoProgress(0);
  }
  function close() {
    abort();
    setVideoUrl("");
    setVideoLoading(false);
  }
  async function loadVideo(entry) {
    const controller = new AbortController();
    controllerRef.current = controller;
    setError("");
    setVideoLoading(true);
    setVideoProgress(0);
    try {
      const startResponse = await startVideo(entry.path, controller.signal);
      if (!startResponse.ok) {
        const data = await startResponse.json();
        throw new Error(data.detail || "Could not load video");
      }
      const { job_id: jobId, video_url: readyVideoUrl } = await startResponse.json();
      if (readyVideoUrl) {
        setVideoProgress(100);
        setVideoUrl(readyVideoUrl);
        return;
      }
      while (!controller.signal.aborted) {
        const statusResponse = await videoJob(jobId, controller.signal);
        const status = await statusResponse.json();
        if (!statusResponse.ok) throw new Error(status.detail || "Could not get video status");
        setVideoProgress(status.progress);
        if (status.status === "failed") throw new Error(status.error || "Could not prepare video");
        if (status.status === "ready") {
          setVideoUrl(status.video_url);
          break;
        }
        await new Promise((resolve) => setTimeout(resolve, 100));
      }
    } catch (err) {
      if (err.name !== "AbortError") setError(err.message);
    } finally {
      if (controllerRef.current === controller) controllerRef.current = null;
      setVideoLoading(false);
    }
  }
  return { videoUrl, videoLoading, videoProgress, abort, reset, close, loadVideo };
}

// src/cloudview/client/src/app.jsx
function App() {
  const [route, setRoute] = useState4(readRoute());
  const [selectedPath, setSelectedPath] = useState4(null);
  const [hideSelection, setHideSelection] = useState4(false);
  const [error, setError] = useState4("");
  const [openedImage, setOpenedImage] = useState4(null);
  const [disconnected, setDisconnected] = useState4(false);
  const fullscreenImageRef = useRef6(null);
  const logoutPointerRef = useRef6(false);
  const selectedEntryRef = useRef6(null);
  const previewTouchStartRef = useRef6(null);
  const normalViewportScaleRef = useRef6(window.visualViewport?.scale ?? 1);
  const fullscreenStatus = openedImage?.preview_path ? openedImage.preview_status : openedImage?.status;
  const path = route.path;
  const video = useVideo({ setError });
  const session2 = useSession({ onLock: resetAppState, onLogout: video.abort });
  const {
    unlocked,
    sessionChecked,
    password,
    setPassword,
    unlockError,
    setUnlockError,
    unlockSuccess,
    shake,
    submitPassword,
    logout: logout2
  } = session2;
  const directory = useDirectory({ path, unlocked, openedImage, setOpenedImage, setError, selectedEntryRef });
  const { entries, setEntries, listStale, location } = directory;
  const navigation = useNavigation({
    route,
    setRoute,
    openedImage,
    setOpenedImage,
    setSelectedPath,
    setHideSelection,
    entries,
    unlocked,
    video,
    selectedEntryRef
  });
  const { navigate, openEntry, closePreview, stepMedia, typeSearchRef } = navigation;
  const { videoUrl, videoLoading, videoProgress, loadVideo } = video;
  useEffect5(() => {
    if ("serviceWorker" in navigator) {
      navigator.serviceWorker.register("../service-worker.js", { scope: "/" }).catch(() => {
      });
    }
  }, []);
  useEffect5(() => {
    const viewport = window.visualViewport;
    if (!viewport) return;
    const updateViewport = () => {
      if (viewport.scale > normalViewportScaleRef.current + 0.01) return;
      const root = document.documentElement;
      root.style.setProperty("--visual-viewport-top", `${viewport.offsetTop}px`);
      root.style.setProperty("--visual-viewport-left", `${viewport.offsetLeft}px`);
      root.style.setProperty("--visual-viewport-width", `${viewport.width}px`);
      root.style.setProperty("--visual-viewport-height", `${viewport.height}px`);
    };
    let orientationTimer;
    const updateAfterOrientation = () => {
      window.clearTimeout(orientationTimer);
      orientationTimer = window.setTimeout(updateViewport, 250);
    };
    updateViewport();
    viewport.addEventListener("resize", updateViewport);
    viewport.addEventListener("scroll", updateViewport);
    window.addEventListener("resize", updateViewport);
    window.addEventListener("orientationchange", updateAfterOrientation);
    return () => {
      viewport.removeEventListener("resize", updateViewport);
      viewport.removeEventListener("scroll", updateViewport);
      window.removeEventListener("resize", updateViewport);
      window.removeEventListener("orientationchange", updateAfterOrientation);
      window.clearTimeout(orientationTimer);
    };
  }, []);
  useEffect5(() => {
    const image = fullscreenImageRef.current;
    const container = image?.parentElement;
    if (!image || !container) return;
    const fitImage = () => {
      if (!image.naturalWidth || !image.naturalHeight) return;
      const { width, height } = container.getBoundingClientRect();
      const scale = Math.min(width / image.naturalWidth, height / image.naturalHeight);
      image.style.width = `${image.naturalWidth * scale}px`;
      image.style.height = `${image.naturalHeight * scale}px`;
    };
    if (image.complete) fitImage();
    image.addEventListener("load", fitImage);
    const observer = new ResizeObserver(fitImage);
    observer.observe(container);
    return () => {
      image.removeEventListener("load", fitImage);
      observer.disconnect();
    };
  }, [openedImage?.path]);
  function resetAppState() {
    directory.reset();
    setError("");
    navigation.reset();
  }
  useKeyboardNavigation({
    unlocked,
    openedImage,
    logout: logout2,
    openInFinder: openInFinder2,
    closePreview,
    stepMedia,
    selectedPath,
    setSelectedPath,
    setHideSelection,
    entries,
    path,
    navigate,
    openEntry,
    typeSearchRef
  });
  async function openInFinder2() {
    setError("");
    try {
      const response = await openInFinder(path);
      const data = await response.json();
      if (!response.ok) throw new Error(data.detail || "Could not open folder in Finder");
    } catch (err) {
      setError(err.message);
    }
  }
  const groups = [
    { title: "Folders", entries: entries.filter((entry) => entry.is_dir) },
    { title: "Photos", entries: entries.filter((entry) => !entry.is_dir && entry.is_image) },
    { title: "Videos", entries: entries.filter((entry) => !entry.is_dir && entry.is_video) },
    { title: "Other", entries: entries.filter((entry) => !entry.is_dir && !entry.is_image && !entry.is_video) }
  ].filter((group) => group.entries.length);
  if (disconnected) return /* @__PURE__ */ h5(DisconnectedPage, null);
  if (!sessionChecked) return null;
  if (!unlocked) return /* @__PURE__ */ h5(LoginPage, { password, setPassword, unlockError, setUnlockError, unlockSuccess, shake, submitPassword });
  return /* @__PURE__ */ h5("main", { onClick: (event) => {
    if (!event.target.closest?.("[data-entry-path]")) {
      setSelectedPath(null);
      setHideSelection(false);
    }
  } }, !openedImage && /* @__PURE__ */ h5(
    BrowserPage,
    {
      location,
      error,
      entries,
      listStale,
      groups,
      setEntries,
      hideSelection,
      selectedPath,
      setSelectedPath,
      setHideSelection,
      typeSearchRef,
      navigate,
      openEntry,
      routeUrl,
      retryPreview,
      logoutPointerRef,
      logout: logout2
    }
  ), openedImage && /* @__PURE__ */ h5(
    PreviewPage,
    {
      openedImage,
      videoUrl,
      videoLoading,
      videoProgress,
      fullscreenStatus,
      fullscreenImageRef,
      retryPreview,
      loadVideo,
      setEntries,
      setOpenedImage,
      closePreview,
      stepMedia,
      previewTouchStartRef,
      normalViewportScaleRef,
      error
    }
  ));
}
render(/* @__PURE__ */ h5(App, null), document.getElementById("app"));
