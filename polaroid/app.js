/* =====================================================
           ELEMENTOS
        ===================================================== */

        const fileInput =
            document.getElementById("fileInput");

        const photo =
            document.getElementById("photo");

        const photoWindow =
            document.getElementById("photoWindow");

        const placeholder =
            document.getElementById("placeholder");

        const polaroid =
            document.getElementById("polaroid");

        const previewArea =
            document.querySelector(".preview-area");


        const zoom =
            document.getElementById("zoom");

        const rotation =
            document.getElementById("rotation");

        const posX =
            document.getElementById("posX");

        const posY =
            document.getElementById("posY");


        const zoomValue =
            document.getElementById("zoomValue");

        const rotationValue =
            document.getElementById("rotationValue");

        const posXValue =
            document.getElementById("posXValue");

        const posYValue =
            document.getElementById("posYValue");


        const frameColor =
            document.getElementById("frameColor");


        const relief =
            document.getElementById("relief");

        const reliefValue =
            document.getElementById("reliefValue");


        const textInput =
            document.getElementById("textInput");

        const textCount =
            document.getElementById("textCount");

        const textSize =
            document.getElementById("textSize");

        const textSizeValue =
            document.getElementById("textSizeValue");

        const textColor =
            document.getElementById("textColor");

        const polaroidText =
            document.getElementById("polaroidText");


        const download =
            document.getElementById("download");

        const reset =
            document.getElementById("reset");


        /* =====================================================
           ESTADO
        ===================================================== */

        let imageLoaded = false;

        let imageX = 0;
        let imageY = 0;

        let dragging = false;

        let startMouseX = 0;
        let startMouseY = 0;

        let startImageX = 0;
        let startImageY = 0;


        /* =====================================================
           CONSTANTES DE EXPORTACIÓN
        ===================================================== */

        const EXPORT_SCALE = 3;

        const WIDTH = 420;
        const HEIGHT = 510;

        const FRAME_X = 20;
        const FRAME_Y = 20;

        const FRAME_WIDTH = 380;
        const FRAME_HEIGHT = 420;


        /*
            Gris neutro de la zona fotográfica.
        
            Es el mismo valor utilizado
            en preview y exportación.
        */

        const PHOTO_BACKGROUND =
            "#c8c8c8";


        /* =====================================================
           ESCALA VISUAL MOBILE
        ===================================================== */

        function updatePreviewScale() {

            if (window.innerWidth > 850) {

                polaroid.style.setProperty(
                    "--preview-scale",
                    "1"
                );

                return;
            }


            const areaWidth =
                previewArea.clientWidth;


            const areaHeight =
                previewArea.clientHeight;


            const availableWidth =
                areaWidth - 20;


            const availableHeight =
                areaHeight - 20;


            const scaleX =
                availableWidth / WIDTH;


            const scaleY =
                availableHeight / HEIGHT;


            const scale =
                Math.min(
                    scaleX,
                    scaleY,
                    1
                );


            polaroid.style.setProperty(
                "--preview-scale",
                scale
            );
        }


        /* =====================================================
           CARGAR IMAGEN
        ===================================================== */

        fileInput.addEventListener(
            "change",
            () => {

                const file =
                    fileInput.files[0];


                if (!file) {
                    return;
                }


                const reader =
                    new FileReader();


                reader.onload =
                    event => {

                        photo.src =
                            event.target.result;


                        photo.onload =
                            () => {

                                imageLoaded =
                                    true;


                                placeholder.style.display =
                                    "none";


                                download.disabled =
                                    false;


                                centerImage();


                                setInitialZoom();


                                updateImage();
                            };
                    };


                reader.readAsDataURL(file);
            }
        );


        /* =====================================================
           CENTRAR IMAGEN
        ===================================================== */

        function centerImage() {

            imageX = 0;

            imageY = 0;

            posX.value = 0;

            posY.value = 0;

            updatePositionLabels();
        }


        /* =====================================================
           ZOOM INICIAL
        ===================================================== */

        function setInitialZoom() {

            const scaleX =
                photoWindow.clientWidth /
                photo.naturalWidth;


            const scaleY =
                photoWindow.clientHeight /
                photo.naturalHeight;


            const scale =
                Math.max(
                    scaleX,
                    scaleY
                );


            const initialZoom =
                scale * 100;


            const minZoom =
                Math.max(
                    10,
                    Math.floor(initialZoom)
                );


            zoom.min =
                minZoom;


            zoom.value =
                minZoom;


            updateZoomLabel();
        }


        /* =====================================================
           ACTUALIZAR IMAGEN
        ===================================================== */

        function updateImage() {

            if (!imageLoaded) {
                return;
            }


            const scale =
                Number(zoom.value) / 100;


            const angle =
                Number(rotation.value);


            photo.style.transform = `
        translate(
            calc(-50% + ${imageX}px),
            calc(-50% + ${imageY}px)
        )
        rotate(${angle}deg)
        scale(${scale})
    `;
        }


        /* =====================================================
           CONTROLES DE FOTO
        ===================================================== */

        zoom.addEventListener(
            "input",
            () => {

                updateZoomLabel();

                updateImage();
            }
        );


        rotation.addEventListener(
            "input",
            () => {

                updateRotationLabel();

                updateImage();
            }
        );


        posX.addEventListener(
            "input",
            () => {

                imageX =
                    Number(posX.value);

                updatePositionLabels();

                updateImage();
            }
        );


        posY.addEventListener(
            "input",
            () => {

                imageY =
                    Number(posY.value);

                updatePositionLabels();

                updateImage();
            }
        );


        function updateZoomLabel() {

            zoomValue.textContent =
                `${zoom.value}%`;
        }


        function updateRotationLabel() {

            rotationValue.textContent =
                `${rotation.value}°`;
        }


        function updatePositionLabels() {

            posXValue.textContent =
                Math.round(imageX);


            posYValue.textContent =
                Math.round(imageY);
        }


        /* =====================================================
           COLOR DEL MARCO
        ===================================================== */

        frameColor.addEventListener(
            "input",
            () => {

                polaroid.style.backgroundColor =
                    frameColor.value;
            }
        );


        /* =====================================================
           RELIEVE
        ===================================================== */

        relief.addEventListener(
            "input",
            updateRelief
        );


        function updateRelief() {

            const value =
                Number(relief.value);


            reliefValue.textContent =
                `${value}%`;


            const blur =
                10 + value * 0.45;


            const opacity =
                0.15 + value / 250;


            const inset =
                value / 20;


            polaroid.style.boxShadow = `

        0 ${10 + value * 0.4}px
        ${blur}px
        rgba(0, 0, 0, ${opacity}),

        0 3px 7px
        rgba(0, 0, 0, 0.18),

        inset 0 1px 0
        rgba(255, 255, 255, ${0.35 + value / 250}),

        inset 0 -1px 0
        rgba(0, 0, 0, ${0.04 + value / 1000}),

        inset 0 0
        ${inset}px
        rgba(0, 0, 0, ${value / 1600})
    `;
        }


        /* =====================================================
           TEXTO
        ===================================================== */

        textInput.addEventListener(
            "input",
            updateText
        );


        textSize.addEventListener(
            "input",
            updateText
        );


        textColor.addEventListener(
            "input",
            updateText
        );


        function updateText() {

            const value =
                textInput.value;


            polaroidText.textContent =
                value;


            polaroidText.style.fontSize =
                `${textSize.value}px`;


            polaroidText.style.color =
                textColor.value;


            textSizeValue.textContent =
                `${textSize.value}px`;


            textCount.textContent =
                `${value.length} / 100`;
        }


        /* =====================================================
           ESCALA DEL DRAG
        ===================================================== */

        function getPreviewScale() {

            const value =
                getComputedStyle(polaroid)
                    .getPropertyValue(
                        "--preview-scale"
                    );


            const scale =
                Number(value);


            return scale > 0
                ? scale
                : 1;
        }


        /* =====================================================
           DRAG MOUSE
        ===================================================== */

        photoWindow.addEventListener(
            "mousedown",
            startDrag
        );


        window.addEventListener(
            "mousemove",
            drag
        );


        window.addEventListener(
            "mouseup",
            endDrag
        );


        function startDrag(event) {

            if (!imageLoaded) {
                return;
            }


            dragging = true;


            startMouseX =
                event.clientX;


            startMouseY =
                event.clientY;


            startImageX =
                imageX;


            startImageY =
                imageY;
        }


        function drag(event) {

            if (!dragging) {
                return;
            }


            const scale =
                getPreviewScale();


            const dx =
                (
                    event.clientX -
                    startMouseX
                ) / scale;


            const dy =
                (
                    event.clientY -
                    startMouseY
                ) / scale;


            imageX =
                Math.max(
                    -500,
                    Math.min(
                        500,
                        startImageX + dx
                    )
                );


            imageY =
                Math.max(
                    -500,
                    Math.min(
                        500,
                        startImageY + dy
                    )
                );


            posX.value =
                imageX;


            posY.value =
                imageY;


            updatePositionLabels();

            updateImage();
        }


        function endDrag() {

            dragging = false;
        }


        /* =====================================================
           DRAG TOUCH
        ===================================================== */

        photoWindow.addEventListener(
            "touchstart",
            event => {

                if (!imageLoaded) {
                    return;
                }


                const touch =
                    event.touches[0];


                dragging = true;


                startMouseX =
                    touch.clientX;


                startMouseY =
                    touch.clientY;


                startImageX =
                    imageX;


                startImageY =
                    imageY;
            },
            {
                passive: true
            }
        );


        photoWindow.addEventListener(
            "touchmove",
            event => {

                if (!dragging) {
                    return;
                }


                const touch =
                    event.touches[0];


                const scale =
                    getPreviewScale();


                const dx =
                    (
                        touch.clientX -
                        startMouseX
                    ) / scale;


                const dy =
                    (
                        touch.clientY -
                        startMouseY
                    ) / scale;


                imageX =
                    Math.max(
                        -500,
                        Math.min(
                            500,
                            startImageX + dx
                        )
                    );


                imageY =
                    Math.max(
                        -500,
                        Math.min(
                            500,
                            startImageY + dy
                        )
                    );


                posX.value =
                    imageX;


                posY.value =
                    imageY;


                updatePositionLabels();

                updateImage();


                event.preventDefault();
            },
            {
                passive: false
            }
        );


        photoWindow.addEventListener(
            "touchend",
            endDrag
        );


        /* =====================================================
           RESET
        ===================================================== */

        reset.addEventListener(
            "click",
            () => {

                zoom.value =
                    100;


                rotation.value =
                    0;


                posX.value =
                    0;


                posY.value =
                    0;


                imageX =
                    0;


                imageY =
                    0;


                frameColor.value =
                    "#f8f7f2";


                relief.value =
                    25;


                textInput.value =
                    "";


                textSize.value =
                    20;


                textColor.value =
                    "#222222";


                polaroid.style.backgroundColor =
                    frameColor.value;


                updateZoomLabel();

                updateRotationLabel();

                updatePositionLabels();

                updateRelief();

                updateText();


                if (imageLoaded) {

                    setInitialZoom();

                    updateImage();
                }
            }
        );


        /* =====================================================
           EXPORTAR PNG
        ===================================================== */

        download.addEventListener(
            "click",
            exportPNG
        );


        function exportPNG() {

            if (!imageLoaded) {
                return;
            }


            /* =================================================
               CANVAS BASE
            ================================================== */

            const canvas =
                document.createElement(
                    "canvas"
                );


            canvas.width =
                WIDTH * EXPORT_SCALE;


            canvas.height =
                HEIGHT * EXPORT_SCALE;


            const ctx =
                canvas.getContext("2d");


            ctx.scale(
                EXPORT_SCALE,
                EXPORT_SCALE
            );


            /* =================================================
               MARCO
            ================================================== */

            /*
                Color base.
            */

            ctx.fillStyle =
                frameColor.value;


            ctx.fillRect(
                0,
                0,
                WIDTH,
                HEIGHT
            );


            /*
                Iluminación muy sutil
                en la parte superior.
            */

            const topGradient =
                ctx.createLinearGradient(
                    0,
                    0,
                    0,
                    HEIGHT
                );


            topGradient.addColorStop(
                0,
                "rgba(255,255,255,0.10)"
            );


            topGradient.addColorStop(
                0.25,
                "rgba(255,255,255,0.025)"
            );


            topGradient.addColorStop(
                0.65,
                "rgba(0,0,0,0)"
            );


            topGradient.addColorStop(
                1,
                "rgba(0,0,0,0.035)"
            );


            ctx.fillStyle =
                topGradient;


            ctx.fillRect(
                0,
                0,
                WIDTH,
                HEIGHT
            );


            /*
                Brillo diagonal extremadamente sutil.
            */

            const diagonalGradient =
                ctx.createLinearGradient(
                    0,
                    0,
                    WIDTH,
                    HEIGHT
                );


            diagonalGradient.addColorStop(
                0,
                "rgba(255,255,255,0.055)"
            );


            diagonalGradient.addColorStop(
                0.35,
                "rgba(255,255,255,0)"
            );


            diagonalGradient.addColorStop(
                0.7,
                "rgba(0,0,0,0)"
            );


            diagonalGradient.addColorStop(
                1,
                "rgba(0,0,0,0.025)"
            );


            ctx.fillStyle =
                diagonalGradient;


            ctx.fillRect(
                0,
                0,
                WIDTH,
                HEIGHT
            );


            /* =================================================
               ZONA DE FOTO
            ================================================== */

            ctx.save();


            ctx.beginPath();


            ctx.rect(
                FRAME_X,
                FRAME_Y,
                FRAME_WIDTH,
                FRAME_HEIGHT
            );


            ctx.clip();


            /*
                Fondo gris neutro.
        
                Esto es importante:
                si la imagen no cubre todo el área,
                este color queda visible en el PNG.
            */

            ctx.fillStyle =
                PHOTO_BACKGROUND;


            ctx.fillRect(
                FRAME_X,
                FRAME_Y,
                FRAME_WIDTH,
                FRAME_HEIGHT
            );


            /* =================================================
               FOTO
            ================================================== */

            const imageScale =
                Number(zoom.value) / 100;


            const drawWidth =
                photo.naturalWidth *
                imageScale;


            const drawHeight =
                photo.naturalHeight *
                imageScale;


            const centerX =
                FRAME_X +
                FRAME_WIDTH / 2 +
                imageX;


            const centerY =
                FRAME_Y +
                FRAME_HEIGHT / 2 +
                imageY;


            ctx.translate(
                centerX,
                centerY
            );


            ctx.rotate(
                Number(rotation.value) *
                Math.PI / 180
            );


            ctx.drawImage(
                photo,

                -drawWidth / 2,
                -drawHeight / 2,

                drawWidth,
                drawHeight
            );


            ctx.restore();


            /* =================================================
               BORDE INTERNO DE LA FOTO
            ================================================== */

            /*
                Se dibuja después de la imagen
                para dar una pequeña sensación
                de profundidad.
            */

            ctx.save();


            ctx.beginPath();


            ctx.rect(
                FRAME_X,
                FRAME_Y,
                FRAME_WIDTH,
                FRAME_HEIGHT
            );


            ctx.strokeStyle =
                "rgba(0,0,0,0.13)";


            ctx.lineWidth =
                1;


            ctx.stroke();


            /*
                Highlight superior/izquierdo.
            */

            ctx.beginPath();

            ctx.moveTo(
                FRAME_X + 1,
                FRAME_Y + FRAME_HEIGHT
            );

            ctx.lineTo(
                FRAME_X + 1,
                FRAME_Y + 1
            );

            ctx.lineTo(
                FRAME_X + FRAME_WIDTH,
                FRAME_Y + 1
            );

            ctx.strokeStyle =
                "rgba(255,255,255,0.22)";

            ctx.lineWidth =
                1;

            ctx.stroke();


            ctx.restore();


            /* =================================================
               TEXTO
            ================================================== */

            const text =
                textInput.value.trim();


            if (text) {

                ctx.fillStyle =
                    textColor.value;


                ctx.font =
                    `${textSize.value}px Arial`;


                ctx.textAlign =
                    "center";


                ctx.textBaseline =
                    "middle";


                const maxWidth =
                    WIDTH - 50;


                const words =
                    text.split(/\s+/);


                const lines = [];


                let currentLine =
                    "";


                for (
                    const word of words
                ) {

                    const testLine =
                        currentLine
                            ? currentLine +
                            " " +
                            word
                            : word;


                    const width =
                        ctx.measureText(
                            testLine
                        ).width;


                    if (
                        width > maxWidth &&
                        currentLine
                    ) {

                        lines.push(
                            currentLine
                        );


                        currentLine =
                            word;

                    } else {

                        currentLine =
                            testLine;
                    }
                }


                if (currentLine) {

                    lines.push(
                        currentLine
                    );
                }


                /*
                    Máximo dos líneas.
                */

                const finalLines =
                    lines.slice(0, 2);


                const lineHeight =
                    Number(textSize.value) *
                    1.1;


                const startY =
                    HEIGHT -
                    36 -
                    (
                        (
                            finalLines.length - 1
                        ) *
                        lineHeight /
                        2
                    );


                finalLines.forEach(
                    (line, index) => {

                        ctx.fillText(
                            line,

                            WIDTH / 2,

                            startY +
                            index *
                            lineHeight
                        );
                    }
                );
            }


            /* =================================================
               ROTACIÓN FINAL
            ================================================== */

            const angle =
                -2 *
                Math.PI /
                180;


            const sin =
                Math.abs(
                    Math.sin(angle)
                );


            const cos =
                Math.abs(
                    Math.cos(angle)
                );


            const finalWidth =
                WIDTH * cos +
                HEIGHT * sin;


            const finalHeight =
                WIDTH * sin +
                HEIGHT * cos;


            const finalCanvas =
                document.createElement(
                    "canvas"
                );


            finalCanvas.width =
                Math.ceil(
                    finalWidth *
                    EXPORT_SCALE
                );


            finalCanvas.height =
                Math.ceil(
                    finalHeight *
                    EXPORT_SCALE
                );


            const finalCtx =
                finalCanvas.getContext(
                    "2d"
                );


            finalCtx.scale(
                EXPORT_SCALE,
                EXPORT_SCALE
            );


            finalCtx.translate(
                finalWidth / 2,
                finalHeight / 2
            );


            finalCtx.rotate(
                angle
            );


            finalCtx.drawImage(
                canvas,

                -WIDTH / 2,
                -HEIGHT / 2,

                WIDTH,
                HEIGHT
            );


            /* =================================================
               DESCARGA
            ================================================== */

            finalCanvas.toBlob(
                blob => {

                    if (!blob) {
                        return;
                    }


                    const url =
                        URL.createObjectURL(
                            blob
                        );


                    const link =
                        document.createElement(
                            "a"
                        );


                    link.href =
                        url;


                    link.download =
                        "polaroid.png";


                    document.body.appendChild(
                        link
                    );


                    link.click();


                    link.remove();


                    URL.revokeObjectURL(
                        url
                    );

                },
                "image/png"
            );
        }


        /* =====================================================
           RESPONSIVE
        ===================================================== */

        window.addEventListener(
            "resize",
            updatePreviewScale
        );


        /* =====================================================
           INICIALIZACIÓN
        ===================================================== */

        updatePreviewScale();

        updateZoomLabel();

        updateRotationLabel();

        updatePositionLabels();

        updateRelief();

        updateText();